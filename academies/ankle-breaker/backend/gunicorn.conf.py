import multiprocessing

bind = "127.0.0.1:5011"
# SYSTEM.md §8: 워커 수는 CPU 코어 × 2 + 1 미만으로 둔다.
workers = max(2, min(multiprocessing.cpu_count() * 2, 4))
timeout = 30
accesslog = "-"
errorlog = "-"
forwarded_allow_ips = "127.0.0.1"
