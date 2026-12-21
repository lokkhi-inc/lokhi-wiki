# Lokhi wiki: build, preview and deploy to GitHub Pages.
#   make build     build wiki + lokhi-atlas into _site/ (for the real Pages subpath)
#   make preview   serve the build locally under that same subpath
#   make deploy    build, then publish _site/ to the gh-pages branch
SHELL := bash
.DEFAULT_GOAL := help

SITE_DIR := _site
PORT     ?= 8000
# Base path the site is hosted under, taken from `origin` (/<repo>, or empty for <owner>.github.io).
# Override with e.g. `make build BASE=/other-name`.
BASE     ?= $(shell scripts/pages-info.sh base 2>/dev/null || echo /lokhi-wiki)

.PHONY: help build build-all preview preflight deploy deploy-all clean

help:
	@echo "make build | build-all    build wiki + atlas into $(SITE_DIR)/ (base: '$(BASE)')"
	@echo "make preview              build, then serve at http://localhost:$(PORT)$(BASE)/"
	@echo "make deploy | deploy-all  build and publish to the gh-pages branch"
	@echo "make clean                remove $(SITE_DIR)/ and the atlas build output"

build build-all:
	scripts/build.sh "$(BASE)"

preview: build
	scripts/preview.sh "$(BASE)" "$(PORT)"

preflight:
	scripts/deploy.sh --check

# Preflight runs first so a missing remote or login fails before the (slow) build.
deploy deploy-all: preflight build
	scripts/deploy.sh

clean:
	rm -rf $(SITE_DIR) lokhi-atlas/dist lokhi-atlas/.astro
