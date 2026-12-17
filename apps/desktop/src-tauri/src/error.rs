use serde::ser::SerializeStruct;
use serde::{Serialize, Serializer};

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{0} not found")]
    NotFound(String),
    #[error("permission denied: {0}")]
    Denied(String),
    #[error("invalid input: {0}")]
    Invalid(String),
    #[error("unavailable: {0}")]
    Unavailable(String),
    #[error("aborted")]
    Aborted,
    #[error("timed out")]
    Timeout,
}

impl AppError {
    pub fn code(&self) -> &'static str {
        match self {
            AppError::NotFound(_) => "ENOENT",
            AppError::Denied(_) => "EPERM",
            AppError::Invalid(_) => "EINVAL",
            AppError::Unavailable(_) => "EUNAVAILABLE",
            AppError::Aborted => "EABORTED",
            AppError::Timeout => "ETIMEDOUT",
        }
    }

    pub fn from_io(err: std::io::Error) -> Self {
        match err.kind() {
            std::io::ErrorKind::NotFound => AppError::NotFound(err.to_string()),
            std::io::ErrorKind::PermissionDenied => AppError::Denied(err.to_string()),
            std::io::ErrorKind::InvalidInput => AppError::Invalid(err.to_string()),
            std::io::ErrorKind::TimedOut => AppError::Timeout,
            _ => AppError::Unavailable(err.to_string()),
        }
    }
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut state = serializer.serialize_struct("AppError", 2)?;
        state.serialize_field("code", self.code())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}
