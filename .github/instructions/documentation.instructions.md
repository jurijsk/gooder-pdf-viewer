---
title: Writing documentation — library docs, current state, no client
description: Apply when writing the README, .meta/, .github/ or comments. Point at a library's own documentation instead of restating it, document the current state and not its history, and name no client.
applyTo: '{.meta/**,.github/**,**/README.md}'
---

# Writing documentation

**Point at a library's own documentation; don't restate it:**

- This library leans on tools that document themselves: PDF.js, Vite+, Playwright. Where something here has to explain one of them, **link to the tool's own doc and write only what that doc cannot say**: which of its features we use, what we decided to do differently, and where our files sit.
- **The test: would this sentence have to change when the tool changes?** If yes, it is theirs. A restated option list or output shape decays silently, because nothing fails when a copy goes stale.

**Document the current state, not its history:**

- The repository is a snapshot of how things are now. Don't keep "previous state" notes, "before / after" comparisons, "we used to do X" sections or commentary on rejected approaches. If a fact stops being true, remove it. History lives in `git log` and commit messages.

**Name no client:**

- The library is public and knows no project that uses it. The README, the docs, the examples and the comments describe the library in its own terms, with neutral, made-up examples. A need that came from one client is written as the general need.
