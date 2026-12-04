# 🌙 night-mode for Claude Code

One button. Click **🌙 Going to sleep** and Claude Code keeps working through your task queue all night. It resumes by itself after your usage limit resets, then hands you a morning report when you click **☀️ I'm awake**.

## Why

Claude Code stops whenever it needs a permission, a decision, or the usage limit resets. If you sleep through that, the night is wasted. night-mode fixes the three causes:

- **Questions up front.** At bedtime Claude asks everything it will need, saves your answers to `NIGHT_ANSWERS.md`, then never interrupts you again. New questions go to `BLOCKED.md`.
- **Limit-proof loop.** A heartbeat re-prompts Claude after 15 minutes of silence, so work restarts after the usage limit resets.
- **Mac stays awake.** It runs `caffeinate` while night mode is on, and warns you if you are on battery.

## Install

```
/plugin install night-mode --marketplace Mannan-Tyagi/claude-night-mode
```

Start a new chat (or run `/reload-plugins`). A button appears above the prompt box.

## Use

1. Switch the session to **auto mode**, so routine actions do not wait for approval.
2. Plug in the charger and keep the lid **open**. Closing it on battery sleeps the Mac and stops everything.
3. Click **🌙 Going to sleep** and answer the bedtime questions.
4. In the morning click **☀️ I'm awake**. Claude summarizes `NIGHT_LOG.md` and lists the questions in `BLOCKED.md`.

If `NIGHT_MODE.md` is missing, Claude creates it. Edit its queue before bed to steer the night.

## Limits

- It cannot approve permission prompts. Use auto mode and keep tasks to local work.
- The restart after a limit reset happens within about 20 minutes, not instantly.
- Turn off by clicking the button, pressing stop, or when Claude ends a reply with `NIGHT_DONE`.

## License

MIT
