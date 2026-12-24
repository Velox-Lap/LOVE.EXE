# LOVE.EXE Platform Workspace

This is the new platform application, isolated from the stable root-level 6.0.1 birthday experience.

## Local development

```bash
cd platform
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Current slice (0.1.0)

- Accountless local guest profiles (up to two profiles on one browser).
- IndexedDB persistence for profiles and memory records.
- Virtual desktop navigation.
- Memory Journal create/list/delete.
- Daily Question prompt.
- Safe app-scoped terminal commands.
- Responsive dark sci-fi / pixel-minimal design direction.

## Not yet implemented

Cloud sync, Supabase pairing, media uploads, 2D game runtime, AI services, and multiplayer are deliberately not simulated as working features. The UI labels these as planned or pending. Do not add secrets to the frontend.

## Data note

This preview stores data in the current browser's IndexedDB. Clearing browser site data can remove it. Do not store passwords, credentials, or highly sensitive information. Cloud recovery and export/import are planned follow-on work.
