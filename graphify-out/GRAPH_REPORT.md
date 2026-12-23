# Graph Report - tattoo-schedule-admin  (2026-12-23)

## Corpus Check
- 14 files · ~13,009 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 135 nodes · 215 edges · 12 communities (9 shown, 2 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fc050738`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- compilerOptions
- package.json
- vercel.json
- devDependencies
- ChatBriefingsPage.tsx
- scheduleConfig.ts
- CalendarBoard.tsx
- admin-login.js
- briefings.js
- media.js

## God Nodes (most connected - your core abstractions)
1. `App()` - 18 edges
2. `compilerOptions` - 15 edges
3. `ChatBriefingsPage()` - 11 edges
4. `haptic()` - 8 edges
5. `CalendarBoard()` - 8 edges
6. `react` - 6 edges
7. `ScheduleSettings()` - 6 edges
8. `generatePreviewSlots()` - 6 edges
9. `lucide-react` - 5 edges
10. `extractChatBriefings()` - 5 edges

## Surprising Connections (you probably didn't know these)
- `App()` --calls--> `isSameDay()`  [EXTRACTED]
  src/App.tsx → src/CalendarBoard.tsx
- `App()` --calls--> `extractChatBriefings()`  [EXTRACTED]
  src/App.tsx → src/ChatBriefingsPage.tsx
- `CalendarBoard()` --calls--> `formatDaysSummary()`  [EXTRACTED]
  src/CalendarBoard.tsx → src/scheduleConfig.ts
- `CalendarBoard()` --calls--> `parseTimeToMinutes()`  [EXTRACTED]
  src/CalendarBoard.tsx → src/scheduleConfig.ts
- `App()` --calls--> `loadLocalScheduleConfig()`  [EXTRACTED]
  src/App.tsx → src/scheduleConfig.ts

## Import Cycles
- None detected.

## Communities (12 total, 2 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.15
Nodes (22): react, App(), changeView(), deleteBriefing(), handleLogin(), handleLogout(), handleSaveScheduleConfig(), setRowStatus() (+14 more)

### Community 1 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+8 more)

### Community 2 - "package.json"
Cohesion: 0.10
Nodes (20): dependencies, lucide-react, react, react-dom, @supabase/supabase-js, name, private, scripts (+12 more)

### Community 3 - "vercel.json"
Cohesion: 0.29
Nodes (6): buildCommand, framework, headers, outputDirectory, rewrites, $schema

### Community 4 - "devDependencies"
Cohesion: 0.33
Nodes (6): devDependencies, @types/react, @types/react-dom, typescript, vite, @vitejs/plugin-react

### Community 5 - "ChatBriefingsPage.tsx"
Cohesion: 0.15
Nodes (20): ChatBriefingsPage(), ChatStage, displayName(), extractChatBriefings(), FilterKey, formatBookingFull(), formatBookingShort(), formatDateTimeFull() (+12 more)

### Community 6 - "scheduleConfig.ts"
Cohesion: 0.32
Nodes (12): DEFAULT_SCHEDULE_CONFIG, formatDaysSummary(), formatMinutesToTime(), generatePreviewSlots(), parseTimeToMinutes(), ScheduleConfig, SLOT_INTERVALS, SlotInterval (+4 more)

### Community 7 - "CalendarBoard.tsx"
Cohesion: 0.22
Nodes (12): lucide-react, CalendarBoard(), CalendarBooking, CalViewMode, haptic(), isSameDay(), MONTHS, startOfDay() (+4 more)

### Community 9 - "admin-login.js"
Cohesion: 0.83
Nodes (3): handler(), safeEq(), signToken()

## Knowledge Gaps
- **56 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+51 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 57 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.tsx` to `package.json`, `ChatBriefingsPage.tsx`, `scheduleConfig.ts`, `CalendarBoard.tsx`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **Why does `lucide-react` connect `CalendarBoard.tsx` to `App.tsx`, `package.json`, `ChatBriefingsPage.tsx`, `scheduleConfig.ts`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `package.json`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _56 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Should `ChatBriefingsPage.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14761904761904762 - nodes in this community are weakly interconnected._