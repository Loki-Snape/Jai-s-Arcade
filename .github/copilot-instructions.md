# Jai's Arcade conventions
- Stack: React 18 + Vite client, Express + pg server, ES modules everywhere.
- Make only the changes the prompt asks for. Do not touch other files or refactor unrelated code.
- Do not add dependencies without asking.
- Never draw menus, scores or end screens with ctx.fillText. React renders them.
- Game ids are TEXT strings like 'game4-frequency-tuner', never UUIDs.
- The client calls the API with paths starting /api/... and VITE_API_BASE_URL has no trailing /api.
- After each change, list the files you changed and how to test it.
