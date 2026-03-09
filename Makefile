build:
	tsc

watch:
	tsc -w

push: build
	clasp push

.PHONY: build watch
