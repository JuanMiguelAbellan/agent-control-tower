# Task manager (mcp-write-safe)

mcp-write-safe exposes nine tools: list_tasks, get_task, create_task, update_task, delete_task,
restore_task, list_trash, purge_trash and list_audit_log.

delete_task and purge_trash are destructive and require `confirm: true`. Called without it, they
describe what they would do and ask for confirmation instead of acting. delete_task only moves a task
to a trash; it is never erased until purge_trash is called on it explicitly, and that is the only
operation in the whole server that cannot be undone.

Every write — create, update, delete, restore, purge — is appended to an audit log, visible through
list_audit_log: who changed what, when, and through which tool.
