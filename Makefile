.PHONY: verify test replay-hook test-gesture e2e-sim-approval test-review build clean

verify: test

test:
	npx vitest run

replay-hook:
	npx vitest run tests/hook/replay.test.ts

test-gesture:
	npx vitest run tests/gesture/replay.test.ts

e2e-sim-approval:
	npx vitest run tests/e2e/sim-approval.test.ts

test-review:
	npx vitest run tests/review/golden.test.ts

build:
	npx tsc

clean:
	rm -rf dist
