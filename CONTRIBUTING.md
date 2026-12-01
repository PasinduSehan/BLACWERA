# Developer Guidelines & Workflow

Welcome to the BLACWERA ERP development team! Please follow these guidelines when contributing:

## 1. Branch Naming Convention
Never push directly to main. Create a new branch from main for every task:
- eat/<feature-name> - New features (e.g., eat/jwt-auth)
- ix/<bug-name> - Bug fixes (e.g., ix/stock-calculation)
- chore/<task-name> - Setup, configs, docs (e.g., chore/docker-setup)

## 2. Commit Messages (Conventional Commits)
- eat: add user login endpoint
- ix: resolve negative stock bug
- docs: update API setup instructions

## 3. Pull Request (PR) Process
1. Ensure your code runs without errors locally.
2. Open a Pull Request targeting the main branch.
3. Link the relevant GitHub Issue in the PR description.
4. Wait for the Tech Lead to review and approve your PR.
