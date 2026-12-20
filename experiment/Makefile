.PHONY: all data render baselines pilot models score charts web test clean
all: ; python run_all.py
data: ; python run_all.py --until data
render: ; python run_all.py --until render
baselines: ; python run_all.py --until baselines
pilot: ; python run_all.py --pilot
models: ; python run_all.py --until models
score: ; python run_all.py --until score
charts: ; python run_all.py --until charts
test: ; python -m pytest -q tests
clean: ; rm -rf results/* images/* data/positions.json data/square_frequency.json
