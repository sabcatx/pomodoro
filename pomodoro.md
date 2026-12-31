# Pomodoro Desktop App — Project Specification

## 1. Project overview

A customizable desktop Pomodoro productivity application designed to stay visible while the user works.

The application combines:
- Pomodoro timer
- Task checklist
- Customizable backgrounds
- Local music player
- Native desktop window controls
- Personal productivity settings

The goal is to create a lightweight, visually appealing workspace that remains accessible while the user works in other applications.

## 2. Technology stack

| Component | Technology |
|---|---|
| Desktop runtime | Electron |
| Frontend | React |
| Language | TypeScript |
| Build tool | Vite |
| Styling | Tailwind CSS |
| State management | Zustand |
| Persistence | SQLite or an appropriate local persistence layer |
| Desktop communication | Electron IPC |
| Packaging | Electron Builder |

Use a clean, modular architecture. Keep Electron's main process separate from the renderer. Enable context isolation and disable renderer Node integration.

## 3. Main features

### 3.1 Pomodoro timer

Timer modes:
- Focus session
- Short break
- Long break

Requirements:
- Start, pause, resume, and reset
- Configurable session durations
- Display remaining time and current session type
- Track completed focus sessions
- Session completion notifications and optional sounds
- Optional automatic transitions between sessions

Default durations:
- Focus: 25 minutes
- Short break: 5 minutes
- Long break: 15 minutes
- Long break after 4 completed focus sessions

Timer state must be handled independently of the visual countdown. Use an absolute end timestamp or equivalent time-based approach so the timer remains accurate if the renderer is busy or the window is temporarily inactive.

### 3.2 Task checklist

Requirements:
- Create, edit, and delete tasks
- Mark tasks as completed
- Reorder tasks
- Display completed and remaining task counts
- Persist tasks after restarting the application

Potential future features:
- Task priorities and categories
- Daily task lists
- Associate tasks with Pomodoro sessions
- Task history

### 3.3 Background customization

Requirements:
- Import images from local storage
- Set an imported image as the application background
- Adjust image positioning, scaling, and opacity
- Support solid colors and gradients
- Preserve the selected appearance after restarting
- Maintain readable text contrast regardless of background

Potential future features:
- Multiple saved themes
- Background slideshow
- Background blur
- Custom color presets

### 3.4 Music manager

Start with locally imported audio files. Do not scrape music platforms or integrate copyrighted streaming services.

Requirements:
- Import local audio files
- Play and pause
- Previous and next track
- Seek through a track
- Volume control
- Shuffle
- Repeat track or playlist
- Display current track information
- Manage a simple playlist

Potential future features:
- Multiple playlists
- Remember last played track
- Separate focus and break playlists

### 3.5 Native desktop window management

This is a core feature, not an optional visual enhancement.

#### Always on Top

Provide a user-controlled setting called **Always on Top**.

When enabled:
- Keep the application above other application windows.
- Allow the user to interact with other applications while the Pomodoro window remains visible.
- Allow the setting to be toggled at any time.

When disabled:
- The application behaves like a normal desktop window.

Always-on-top and always-open are separate behaviors.

#### Prevent minimizing

Requirements:
- Do not provide a minimize button.
- Configure the native window as non-minimizable where supported.
- Prevent minimize events where the operating system and Electron permit.
- Do not silently hide the window in the system tray.
- The application should remain visible and running until the user explicitly closes it.

#### Closing

Requirements:
- Provide a clear close button.
- Closing should terminate the application rather than minimize or hide it.
- Handle timer state and data persistence during shutdown.
- Do not confuse closing with minimizing.

Important: Operating systems may still impose window-management behavior outside application control. Test these requirements in the packaged application, not only in development mode.

### 3.6 Settings

Provide a settings interface with:

| Section | Configurations |
|---|---|
| Timer | Focus, short break, and long break durations |
| Sessions | Automatic transitions and long-break interval |
| Notifications | Completion notifications and sounds |
| Window | Always-on-top toggle |
| Appearance | Background, colors, image settings |
| Music | Volume and playback preferences |
| Data | Local persistence and reset options |

## 4. Suggested application layout

### Main workspace

Prioritize the timer.

Suggested layout:
- Header: application name, settings, and close control
- Center: large countdown and session indicator
- Timer controls: start, pause, reset, and session selection
- Task section: checklist and task creation
- Music section: current track and playback controls
- Background: custom image, gradient, or solid color

The interface must remain usable in a compact desktop window.

### Settings panel

Use a separate settings panel, page, or modal containing configuration options.

### Visual direction

- Minimalist and modern
- Desktop-oriented
- Customizable
- Low visual clutter
- Subtle animations
- Strong text readability
- Avoid a generic admin-dashboard appearance
- Avoid excessive borders, cards, and unnecessary panels

## 5. Application architecture

Suggested structure:

```text
pomodoro-desktop/
├── electron/
│   ├── main.ts
│   ├── preload.ts
│   └── windowManager.ts
├── src/
│   ├── components/
│   │   ├── Timer/
│   │   ├── Tasks/
│   │   ├── Music/
│   │   ├── Background/
│   │   └── Settings/
│   ├── hooks/
│   ├── stores/
│   ├── services/
│   ├── types/
│   ├── utils/
│   ├── styles/
│   ├── App.tsx
│   └── main.tsx
├── public/
├── someshit.md
├── package.json
├── tsconfig.json
└── vite.config.ts
```

The structure may evolve as the application grows.

Architecture principles:
- Electron main process handles native window management.
- Preload exposes a restricted API to the renderer.
- Renderer handles the React interface and user interactions.
- Zustand manages shared application state.
- Services handle timer logic, audio, persistence, and settings.
- Components remain modular and reusable.
- Never expose unrestricted Electron or Node APIs directly to the renderer.
- Use a secure preload bridge and validate IPC inputs.

## 6. Data persistence

Persist:
- User settings
- Tasks
- Timer preferences
- Completed session statistics
- Imported background references
- Music playlist references
- Playback preferences

Handle local file paths carefully. Imported files may be moved or deleted, so missing-file handling is required. Store durable references appropriately and avoid assuming that a previously imported file will always exist.

## 7. Development roadmap

| Stage | Objective |
|---|---|
| 1 | Project setup, Electron integration, and desktop window |
| 2 | Functional Pomodoro timer |
| 3 | Task checklist and persistence |
| 4 | Background customization |
| 5 | Music manager |
| 6 | Native window management |
| 7 | Settings and persistence review |
| 8 | Testing and UI refinement |
| 9 | Windows application packaging |

Build incrementally. Keep the application runnable throughout development.

## 8. Acceptance criteria

- [ ] Timer accurately counts down.
- [ ] Timer supports start, pause, resume, and reset.
- [ ] Focus and break sessions work.
- [ ] Tasks can be created, edited, completed, deleted, and reordered.
- [ ] Tasks persist after restarting.
- [ ] Users can import and apply background images.
- [ ] Background settings persist.
- [ ] Local music can be imported and played.
- [ ] Music controls work.
- [ ] Always-on-top can be toggled.
- [ ] The window cannot be minimized through normal window controls.
- [ ] The window remains visible until explicitly closed.
- [ ] Closing properly exits the application.
- [ ] Settings persist after restarting.
- [ ] The packaged Windows application works independently of the development environment.

## 9. Future ideas

Not required for the first version:
- Daily productivity statistics
- Focus session history
- Calendar integration
- Multiple workspace themes
- Keyboard shortcuts
- Custom timer sounds
- Desktop widgets
- Alternative layouts
- Task-based focus sessions
- Automatic startup with Windows

Prioritize a reliable first version before adding these features.
