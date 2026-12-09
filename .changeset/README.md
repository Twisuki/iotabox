# Changesets

本目录记录待发布的变更说明, 由 `@changesets/cli` 读取.

## 流程

| 步骤 | 命令 | 作用 |
|--|--|--|
| 记录变更 | `pnpm changeset` | 选择包与升级类型, 生成一个 md 文件 |
| 预览 | `pnpm changeset status` | 查看下一次发布将产生的版本 |
| 提升版本 | `pnpm changeset version` | 按变更说明提升版本并写 `CHANGELOG.md` |
| 发布 | `pnpm release` | 构建后执行 `changeset publish` |

## 版本策略

- 可发布包: `@iotabox/types`, `@iotabox/icons`, `@iotabox/ui`.
- 其余包为私有, 不参与版本与发布 (`privatePackages` 全部关闭).
- 内部依赖使用 `workspace:*`, 发布时由 pnpm 改写为实际版本, 因此三者需同批发布.
