use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

use futures_util::StreamExt;
use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use rustls::pki_types::{CertificateDer, ServerName, UnixTime};
use rustls::{DigitallySignedStruct, SignatureScheme};
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager};
use tokio::net::TcpStream;
use tokio::sync::{mpsc, oneshot};
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::handshake::client::Response;
use tokio_tungstenite::tungstenite::http::header::{HeaderName, HeaderValue};
use tokio_tungstenite::tungstenite::protocol::WebSocketConfig;
use tokio_tungstenite::tungstenite::Error as WsError;
use tokio_tungstenite::{Connector, MaybeTlsStream, WebSocketStream};

use crate::error::AppError;
use crate::net::ws::{CloseIntent, Prepared, WsConnectResult, WsControl, WsEvent};
use crate::net::ws_io::{ping_timer, read_loop, writer};
use crate::state::AppState;

pub(super) type Socket = WebSocketStream<MaybeTlsStream<TcpStream>>;

#[derive(Debug)]
struct NoVerification(Arc<rustls::crypto::CryptoProvider>);

impl ServerCertVerifier for NoVerification {
    fn verify_server_cert(
        &self,
        _end_entity: &CertificateDer<'_>,
        _intermediates: &[CertificateDer<'_>],
        _server_name: &ServerName<'_>,
        _ocsp_response: &[u8],
        _now: UnixTime,
    ) -> Result<ServerCertVerified, rustls::Error> {
        Ok(ServerCertVerified::assertion())
    }

    fn verify_tls12_signature(
        &self,
        _message: &[u8],
        _cert: &CertificateDer<'_>,
        _dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        Ok(HandshakeSignatureValid::assertion())
    }

    fn verify_tls13_signature(
        &self,
        _message: &[u8],
        _cert: &CertificateDer<'_>,
        _dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        Ok(HandshakeSignatureValid::assertion())
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.0.signature_verification_algorithms.supported_schemes()
    }
}

#[allow(deprecated)]
fn insecure_client_config() -> Result<Arc<rustls::ClientConfig>, AppError> {
    let provider = Arc::new(rustls::crypto::ring::default_provider());
    let config = rustls::ClientConfig::builder_with_provider(provider.clone())
        .with_safe_default_protocol_versions()
        .map_err(|error| AppError::Unavailable(error.to_string()))?
        .dangerous()
        .with_custom_certificate_verifier(Arc::new(NoVerification(provider)))
        .with_no_client_auth();
    Ok(Arc::new(config))
}

fn map_handshake_error(error: WsError) -> AppError {
    if let WsError::Http(response) = &error {
        return AppError::Unavailable(format!(
            "handshake rejected with HTTP {}",
            response.status().as_u16()
        ));
    }
    AppError::Unavailable(error.to_string())
}

fn cleanup(app: &AppHandle, id: &str) {
    let state = app.state::<AppState>();
    state.ws.lock().unwrap().remove(id);
}

async fn handshake(prepared: &Prepared) -> Result<(Socket, Response), AppError> {
    let mut request = prepared
        .url
        .as_str()
        .into_client_request()
        .map_err(|error| AppError::Invalid(error.to_string()))?;
    {
        let headers = request.headers_mut();
        for (name, value) in &prepared.headers {
            let header_name = HeaderName::from_bytes(name.as_bytes())
                .map_err(|error| AppError::Invalid(error.to_string()))?;
            let header_value = HeaderValue::from_str(value)
                .map_err(|error| AppError::Invalid(error.to_string()))?;
            headers.append(header_name, header_value);
        }
        if !prepared.subprotocols.is_empty() {
            let joined = prepared.subprotocols.join(", ");
            let header_value = HeaderValue::from_str(&joined)
                .map_err(|error| AppError::Invalid(error.to_string()))?;
            headers.insert(
                HeaderName::from_static("sec-websocket-protocol"),
                header_value,
            );
        }
    }

    let config = WebSocketConfig::default()
        .max_message_size(Some(prepared.max_message_bytes))
        .max_frame_size(Some(prepared.max_message_bytes));
    let connector = if prepared.url.scheme() == "wss" && !prepared.reject_unauthorized {
        Some(Connector::Rustls(insecure_client_config()?))
    } else {
        None
    };
    let future =
        tokio_tungstenite::connect_async_tls_with_config(request, Some(config), false, connector);
    let outcome = match prepared.timeout {
        Some(duration) => tokio::time::timeout(duration, future)
            .await
            .map_err(|_| AppError::Timeout)?,
        None => future.await,
    };
    outcome.map_err(map_handshake_error)
}

#[allow(clippy::too_many_arguments)]
pub async fn run(
    app: AppHandle,
    id: String,
    prepared: Prepared,
    control_rx: mpsc::Receiver<WsControl>,
    control_tx: mpsc::Sender<WsControl>,
    on_event: Channel<WsEvent>,
    intent: Arc<Mutex<Option<CloseIntent>>>,
    ready: Arc<AtomicBool>,
    handshake_tx: oneshot::Sender<Result<WsConnectResult, AppError>>,
    gate: oneshot::Receiver<()>,
) {
    let _ = gate.await;
    let (stream, response) = match handshake(&prepared).await {
        Ok(pair) => pair,
        Err(error) => {
            let _ = handshake_tx.send(Err(error));
            cleanup(&app, &id);
            return;
        }
    };

    let protocol = response
        .headers()
        .get("sec-websocket-protocol")
        .and_then(|value| value.to_str().ok())
        .map(|value| value.to_string());
    ready.store(true, Ordering::SeqCst);
    if handshake_tx
        .send(Ok(WsConnectResult {
            id: id.clone(),
            protocol,
        }))
        .is_err()
    {
        cleanup(&app, &id);
        return;
    }

    let (sink, read) = stream.split();
    tauri::async_runtime::spawn(writer(sink, control_rx));
    if prepared.ping_interval_ms > 0 {
        tauri::async_runtime::spawn(ping_timer(control_tx.clone(), prepared.ping_interval_ms));
    }

    let info = read_loop(read, control_tx.clone(), &on_event, &intent).await;
    let _ = control_tx.send(WsControl::Stop).await;
    cleanup(&app, &id);
    let _ = on_event.send(WsEvent::Close { info });
}
