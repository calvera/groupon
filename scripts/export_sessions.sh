#!/bin/sh
# Copy the Claude Code session transcripts (main + subagents) into ai-sessions/.
SRC=~/.claude/projects/-home-calvera-Work-calvera-groupon
mkdir -p ai-sessions
cp "$SRC"/*.jsonl ai-sessions/
for d in "$SRC"/*/subagents; do [ -d "$d" ] && cp "$d"/*.jsonl ai-sessions/; done
ls -la ai-sessions
