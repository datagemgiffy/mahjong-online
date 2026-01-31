# Mahjong Zen - Product Requirements Document

## Original Problem Statement
Build a multiplayer, online Mahjong app with hosting and joining sessions with an alphanumeric code. Allow people to set custom names, no login needed. Features include 4 game variants (Riichi, Hong Kong, American, Simplified), host can choose up to 4 players, modern minimalist UI with classic tile designs, and chat functionality.

## Architecture

### Tech Stack
- **Frontend**: React 19 with Tailwind CSS, Shadcn UI components
- **Backend**: FastAPI with WebSocket support
- **Database**: MongoDB for room persistence
- **Real-time**: WebSocket for multiplayer game state sync

### Key Components
- WebSocket Connection Manager - handles real-time connections per room
- GameState Class - manages game logic, tile dealing, turns
- Room Management - create/join with alphanumeric codes

## User Personas
1. **Casual Gamer** - Wants quick games with friends online
2. **Mahjong Enthusiast** - Wants specific variants (Riichi, Hong Kong)
3. **Host** - Creates rooms, selects settings, starts games

## Core Requirements (Static)
- [x] Create/Join rooms with 6-character codes
- [x] Custom player names (no auth)
- [x] 4 game variants: Riichi, Hong Kong, American, Simplified
- [x] 2-4 player support
- [x] Real-time chat
- [x] WebSocket game state sync
- [x] Mobile-responsive UI

## What's Been Implemented (Jan 2026)
- Landing page with Create/Join room options
- Room creation with variant selection (all 4 variants)
- Room joining with code entry
- Lobby with player list, chat, room code display
- Game board with Mahjong tiles (Unicode symbols)
- Turn-based gameplay (draw/discard)
- Real-time chat throughout game
- WebSocket real-time updates

## Prioritized Backlog

### P0 (Critical - Not Done)
- None - Core MVP complete

### P1 (High Priority)
- Tile calling actions (Pon, Chi, Kan, Ron, Tsumo)
- Win condition detection
- Score calculation
- Round/game completion flow

### P2 (Medium Priority)
- Sound effects for tile actions
- Game history/replay
- Player reconnection handling
- Spectator mode

### P3 (Low Priority)
- Player statistics tracking
- Custom room passwords
- Tournament mode
- AI players for practice

## Next Tasks
1. Implement tile calling (Pon/Chi/Kan)
2. Add win detection algorithms
3. Score calculation per variant
4. Sound effects integration
5. Mobile UI optimization
