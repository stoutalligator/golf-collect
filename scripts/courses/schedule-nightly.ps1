# Registers the nightly course job (nightly.mjs) as a Windows scheduled task (current user, no admin needed).
# Runs daily at 7:20 pm local time (just after OpenGolfAPI's quota resets at midnight UTC), wakes the PC if it's asleep,
# and runs as soon as possible after a missed run. It works down scripts/courses/state-queue.json and deletes itself
# when every state is done. Runs only while you're signed in to Windows (a locked screen is fine).
#
#   powershell -ExecutionPolicy Bypass -File scripts/courses/schedule-nightly.ps1

$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$node = (Get-Command node).Source
$taskName = 'GreensKeeper Course Fetch'

$action = New-ScheduledTaskAction -Execute $node -Argument 'scripts\courses\nightly.mjs' -WorkingDirectory $repo
$trigger = New-ScheduledTaskTrigger -Daily -At '7:20PM'
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -WakeToRun -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 10)

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Description 'Add the next states from scripts/courses/state-queue.json: courses (OpenGolfAPI) -> Supabase -> OSM extract -> hole maps. Removes itself when the queue is done.' -Force | Out-Null
$t = Get-ScheduledTask -TaskName $taskName
"Registered '$taskName' ($($t.State)); next run: $((Get-ScheduledTaskInfo -TaskName $taskName).NextRunTime)"
