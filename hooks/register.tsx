import { atom, read, update } from 'claude-code'
import type { EngineInterface, HookStream, Register, Timer } from 'claude-code'

const isOn = atom({ plugin: 'night-mode', key: 'isOn' } as const, false)

const SLEEP = `I'm going to sleep soon. Night mode is ON.
0. If NIGHT_MODE.md does not exist, create it first: rules (never ask me, local work only, park anything needing me in BLOCKED.md, log each finished item to NIGHT_LOG.md) plus a queue of this project's open work.
1. Bedtime briefing: read NIGHT_MODE.md, BLOCKED.md and NIGHT_ANSWERS.md (if they exist), then the files for each queue item.
2. Ask me now, with the AskUserQuestion tool, every decision, preference or sign-off you will need to get through the whole queue tonight. Batch them (up to 4 per call, as many calls as needed). Ask everything now: I will not be here later.
3. Write my answers to NIGHT_ANSWERS.md.
4. Then start work right away and follow NIGHT_MODE.md exactly. From here on, never ask me anything: park new questions in BLOCKED.md and move on.
When every queue item is done or blocked, end your answer with the word NIGHT_DONE.`

const CONTINUE = `Night mode is still ON. Read NIGHT_ANSWERS.md and NIGHT_LOG.md, then continue with the next item in NIGHT_MODE.md. Never ask me. Say NIGHT_DONE only when nothing unblocked is left.`

const AWAKE = `I'm awake. Night mode is OFF. Stop the night work.
Summarize NIGHT_LOG.md (what got done), then list every question in BLOCKED.md so I can answer them one by one.`

const NEXT_MS = 5_000 // gap between normal turns
const BEAT_MS = 5 * 60_000 // heartbeat check
const IDLE_MS = 15 * 60_000 // silence this long = stalled (usage limit, error): nudge again
// ponytail: idle-time guess, not a real "limit reset" signal. Ceiling: a silent
// tool run over 15 min gets one extra queued nudge. Lower IDLE_MS to resume sooner after reset.


let lastActivity = 0
let nextTurn: Timer | undefined
let beat: Timer | undefined
let awake: HookStream<unknown, unknown> | undefined

async function touch($: EngineInterface) {
  lastActivity = await $.clock.now()
}

function stopAll() {
  nextTurn?.cancel()
  beat?.cancel()
  void awake?.return(undefined)
  nextTurn = beat = awake = undefined
}

async function nudge($: EngineInterface) {
  if (!(await read($, isOn))) return
  if ((await $.clock.now()) - lastActivity < IDLE_MS) return
  await touch($)
  void $.prompt.submit({ text: CONTINUE })
}

async function warnIfOnBattery($: EngineInterface) {
  // caffeinate cannot stop lid-close (clamshell) sleep on battery: 3-4 Dec the Mac slept at 23:37 this way.
  const { stdout } = await $.process.run(['pmset', '-g', 'batt'])
  if (stdout.includes('Battery Power')) {
    $.ui.toast('🔌 On battery: plug in and keep the lid open, or the Mac sleeps and night mode stops')
  }
}

async function keepAwake($: EngineInterface) {
  // Keep the Mac awake while night mode is on (dies with the mod or on stop).
  // -i idle, -m disk, -s system (on AC only). No -d: the screen may turn off; the lid must stay open.
  const caf = $.process.spawn({ argv: ['caffeinate', '-ims'] })
  awake = caf
  try {
    for await (const _ of caf) void _
  } catch {
    $.ui.toast('caffeinate failed: keep the Mac awake yourself')
  }
}

function startAll($: EngineInterface) {
  stopAll()
  void keepAwake($)
  void warnIfOnBattery($)
  beat = $.clock.every(BEAT_MS, () => void nudge($))
}

async function continueIfOn($: EngineInterface) {
  if (await read($, isOn)) void $.prompt.submit({ text: CONTINUE })
}

async function turnOff($: EngineInterface, why: string) {
  stopAll()
  await update($, isOn, () => false)
  $.ui.status(undefined)
  $.ui.toast(why)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    if (await read($, isOn)) {
      await touch($)
      startAll($)
      $.ui.status('🌙 Night mode')
    }
    return started
  })

  on('tool.call', async ($, e, next) => {
    await touch($)
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    await touch($)
    if (e.agentId !== undefined || !(await read($, isOn))) return result

    if (e.isAborted) {
      await turnOff($, 'Night mode off (turn stopped)')
      return result
    }
    if (e.answer.includes('NIGHT_DONE')) {
      await turnOff($, 'Night mode off: queue finished. Check BLOCKED.md')
      return result
    }
    // Short turn = likely usage limit or error: leave it to the heartbeat.
    if (e.durationMs >= 60_000) {
      nextTurn?.cancel()
      nextTurn = $.clock.after(NEXT_MS, () => void continueIfOn($))
    }
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const night = await read($, isOn)
    const { Box, Button, Text } = $.ui.resolve(e)

    const toggle = async () => {
      await touch($)
      if (night) {
        await turnOff($, 'Good morning: night mode off')
        void $.prompt.submit({ text: AWAKE })
      } else {
        await update($, isOn, () => true)
        startAll($)
        $.ui.status('🌙 Night mode')
        void $.prompt.submit({ text: SLEEP })
      }
    }

    return (
      <Box>
        <Button
          key="night"
          label={night ? "☀️ I'm awake" : '🌙 Going to sleep'}
          onPress={toggle}
        />
        <Text dimColor>{night ? '  Night mode on: Claude keeps working' : ''}</Text>
      </Box>
    )
  })
}
