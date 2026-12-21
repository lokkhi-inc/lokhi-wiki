PY := .venv/bin/python

.PHONY: setup parse serve
setup:  ## one-time: venv + pdfplumber
	python3 -m venv .venv && .venv/bin/pip install -q -r tools/requirements.txt

parse:  ## PDFs in this folder -> site/data/*   (MASK=1 hides names of individuals)
	$(PY) tools/parse.py $(if $(MASK),--mask-people)

serve:  ## http://localhost:8080  (index.html also opens straight from disk)
	python3 tools/serve.py 8080
