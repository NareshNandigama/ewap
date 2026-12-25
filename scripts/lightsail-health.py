"""Run as root on the EWAP host. Emit only resource counts and service states."""
import json
from pathlib import Path
import shutil
import subprocess
import time

SERVICES = 'api rabbitmq worker postgres redis gateway web ai-service'.split()


def alerts(metrics, states):
    problems = []
    for key, limit in [('cpu_pct', 90), ('disk_pct', 85), ('files', 20000)]:
        if metrics[key] >= limit:
            problems.append(key)
    if metrics['available_mib'] < 300:
        problems.append('available_mib')
    for service in SERVICES:
        if states.get(service) not in ('healthy', 'running'):
            problems.append(service)
    return problems


def cpu():
    ticks = list(map(int, Path('/proc/stat').read_text().splitlines()[0].split()[1:9]))
    return sum(ticks), ticks[3] + ticks[4]


def container_states(rows):
    states = {}
    for row in rows.splitlines():
        name, status, *detail = row.split(maxsplit=2)
        if status == 'running' and detail:
            for health in ('healthy', 'unhealthy', 'health: starting'):
                if detail[0].endswith(f'({health})'):
                    status = health
                    break
        states[name.removeprefix('ewap-local-').removesuffix('-1')] = status
    return states


def main():
    total, idle = cpu()
    time.sleep(5)
    end, rest = cpu()
    disk = shutil.disk_usage('/')
    memory = next(line for line in Path('/proc/meminfo').read_text().splitlines()
                  if line.startswith('MemAvailable:'))
    metrics = dict(cpu_pct=round(100 * (1 - (rest-idle)/max(1, end-total))),
                   available_mib=int(memory.split()[1]) // 1024,
                   files=int(Path('/proc/sys/fs/file-nr').read_text().split()[0]),
                   disk_pct=round(100 * disk.used / disk.total))
    rows = subprocess.check_output([
        'docker', 'ps', '-a', '--filter', 'label=com.docker.compose.project=ewap-local',
        '--format', '{{.Names}} {{.State}} {{.Status}}'], text=True, timeout=15)
    states = container_states(rows)
    problems = alerts(metrics, states)
    print(json.dumps(dict(metrics=metrics, services=states, alerts=problems)), flush=True)
    return int(bool(problems))


if __name__ == '__main__':
    raise SystemExit(main())
