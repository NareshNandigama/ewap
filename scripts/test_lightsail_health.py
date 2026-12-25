import runpy
import unittest
from pathlib import Path

monitor = runpy.run_path(str(Path(__file__).with_name('lightsail-health.py')))
alerts = monitor['alerts']


class TestHealth(unittest.TestCase):
    def setUp(self):
        self.metrics = dict(cpu_pct=10, available_mib=900, disk_pct=25, files=3200)
        self.states = dict.fromkeys(monitor['SERVICES'], 'healthy')
        self.states['worker'] = 'running'

    def test_docker_status(self):
        rows = """ewap-local-api-1 running Up 2 hours (unhealthy)
ewap-local-worker-1 running Up 1 day
ewap-local-web-1 running Up 5 seconds (health: starting)
ewap-local-redis-1 running Up 3 days (healthy)
ewap-local-rabbitmq-1 exited Exited (137) 10 minutes ago"""
        self.assertEqual(monitor['container_states'](rows), dict(
            api='unhealthy', worker='running', web='health: starting',
            redis='healthy', rabbitmq='exited'))

    def test_normal(self):
        self.assertEqual(alerts(self.metrics, self.states), [])

    def test_resource_pressure(self):
        for key, value in dict(cpu_pct=90, available_mib=299, disk_pct=85, files=20000).items():
            self.assertEqual(alerts({**self.metrics, key: value}, self.states), [key])

    def test_outage(self):
        del self.states['rabbitmq']
        self.states.update(worker='exited', api='unhealthy')
        self.assertEqual(set(alerts(self.metrics, self.states)), {'api', 'worker', 'rabbitmq'})


if __name__ == '__main__':
    unittest.main()
