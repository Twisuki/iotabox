import type { Body, Presenter, Summary, ToolContext } from "./types"
import type { ToolPart } from "@/runtime/agent/chat"
import { log } from "@/logger"
import { bashPresenter, isShellShape } from "./bash"
import { editPresenter, isEditShape } from "./edit"
import { relPath } from "./format"
import { GenericBody } from "./generic"
import { hostPresenter } from "./host"
import { isReadShape, readPresenter } from "./read"
import { findPresenter, grepPresenter, isGrepShape, lsPresenter } from "./search"
import { genericSummary } from "./summary"
import { isWriteShape, writePresenter } from "./write"

export type { Body, Meta, MetaTone, Presenter, Summary, ToolContext } from "./types"

export interface ToolView {
  summary: Summary
  Body: Body
}

const presenters = new Map<string, Presenter>()
const prefixes: Array<{ prefix: string, presenter: Presenter }> = []
const shapes: Array<{ test: (ctx: ToolContext) => boolean, presenter: Presenter }> = []
const warned = new Set<string>()

definePresenter(["read"], readPresenter)
definePresenter(["write"], writePresenter)
definePresenter(["edit"], editPresenter)
definePresenter(["bash", "powershell"], bashPresenter)
definePresenter(["grep"], grepPresenter)
definePresenter(["find"], findPresenter)
definePresenter(["ls"], lsPresenter)

definePrefix("iotabox_", hostPresenter)

defineShape(isShellShape, bashPresenter)
defineShape(isEditShape, editPresenter)
defineShape(isWriteShape, writePresenter)
defineShape(isReadShape, readPresenter)
defineShape(isGrepShape, grepPresenter)

export function definePresenter(names: string[], presenter: Presenter): void {
  for (const name of names)
    presenters.set(name, presenter)
}

export function definePrefix(prefix: string, presenter: Presenter): void {
  prefixes.push({ prefix, presenter })
}

export function defineShape(test: (ctx: ToolContext) => boolean, presenter: Presenter): void {
  shapes.push({ test, presenter })
}

export function buildToolContext(part: ToolPart, now: number, cwd: string | null): ToolContext {
  const elapsed = part.durationMs
    ?? (part.phase === "running" && part.startedAt !== null
      ? Math.max(0, now - part.startedAt)
      : null)

  return {
    name: part.name,
    args: part.args,
    rawArgs: part.rawArgs,
    result: part.result,
    partial: part.partial,
    phase: part.phase,
    elapsed,
    durationMs: part.durationMs,
    now,
    rel: path => relPath(cwd, path),
  }
}

export function presentTool(ctx: ToolContext): ToolView {
  for (const presenter of candidatesOf(ctx)) {
    if (presenter.summary === undefined) {
      return {
        summary: genericSummary(ctx),
        Body: presenter.body ?? GenericBody,
      }
    }

    const summary = summarize(presenter, ctx)
    if (summary !== null)
      return { summary, Body: presenter.body ?? GenericBody }
  }

  return {
    summary: genericSummary(ctx),
    Body: GenericBody,
  }
}

function candidatesOf(ctx: ToolContext): Presenter[] {
  const list: Presenter[] = []

  const exact = presenters.get(ctx.name)
  if (exact !== undefined)
    list.push(exact)

  for (const item of prefixes) {
    if (ctx.name.startsWith(item.prefix))
      list.push(item.presenter)
  }

  if (ctx.args !== null && typeof ctx.args === "object" && !Array.isArray(ctx.args)) {
    for (const shape of shapes) {
      if (shape.test(ctx))
        list.push(shape.presenter)
    }
  }

  return list
}

function summarize(presenter: Presenter, ctx: ToolContext): Summary | null {
  try {
    return presenter.summary?.(ctx) ?? null
  }
  catch (error) {
    if (!warned.has(ctx.name)) {
      warned.add(ctx.name)
      log.warn("工具摘要生成失败", ctx.name, error)
    }
    return null
  }
}
