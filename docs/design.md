# DevTrack Design & UI/UX Guidelines

## 1. Brand Identity & Core Principles

* **Brand Name:** `</> DevTrack`
* **Brand Logo:** Distinct blue code brackets icon `</>` (`#2563EB` / `blue-600`) paired with bold dark typography (`slate-900` / `font-bold`).
* **Design Philosophy:** Developer-centric, clean, modern, and high-productivity. The interface balances high information density with breathing room, subtle borders, soft shadows, and delightful micro-interactions without performance overhead.
* **Theme Support:** Clean, high-contrast light mode showcased by default, with seamless toggle to sleek dark mode.

---

## 2. Visual Language & Typography

### Typography
* **Primary Font:** `Inter` (sans-serif) for all headers, UI controls, navigation, and body content.
* **Monospace Font:** `JetBrains Mono` or `Fira Code` for code badges (e.g., `</01>`, `</02>`), task keys, commits, and comments.

### Color Palette (Tailwind Tokens)
| Role | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| **Page Background** | `bg-slate-50` (`#F8FAFC`) | `bg-slate-950` (`#020617`) | Main workspace & viewport background |
| **Card / Surface** | `bg-white` (`#FFFFFF`) | `bg-slate-900` (`#0F172A`) | Containers, modal surfaces, stat cards |
| **Borders** | `border-slate-200` / `border-slate-100` | `border-slate-800` | Dividers, card strokes, inputs |
| **Primary Accent** | `bg-blue-600` / `hover:bg-blue-700` | `bg-blue-500` | Logo bracket, active states, key icons |
| **Primary Buttons** | `bg-slate-900 text-white` | `bg-white text-slate-900` | High-emphasis CTA buttons (`Get Started`, `+ New Project`, `Sign Up`) |
| **Text Primary** | `text-slate-900` | `text-slate-50` | Headings, titles, metric values |
| **Text Muted** | `text-slate-500` / `text-slate-400` | `text-slate-400` | Subtitles, labels, metadata |

### Status & Metric Accent Colors
* **Projects / General:** Soft Blue (`bg-blue-50 text-blue-600 border-blue-100`)
* **Tasks / Active:** Soft Green (`bg-emerald-50 text-emerald-600 border-emerald-100`)
* **Time / Hours:** Soft Purple (`bg-purple-50 text-purple-600 border-purple-100`)
* **Analytics / Completion:** Soft Orange/Amber (`bg-amber-50 text-amber-600 border-amber-100`)
* **Task Statuses:**
  * **Backlog:** Slate Gray (`bg-slate-100 text-slate-700`)
  * **In Progress:** Indigo/Blue (`bg-blue-100 text-blue-700`)
  * **Review:** Amber/Yellow (`bg-amber-100 text-amber-700`)
  * **Done:** Emerald/Green (`bg-emerald-100 text-emerald-700`)

---

## 3. Component Architecture (`shadcn/ui` + Tailwind)

All components live in `frontend/src/components/ui/` built upon Radix UI primitives and styled with Tailwind utility classes:
* **Buttons:** Rounded (`rounded-lg` or `rounded-md`), distinct dark solid variants for CTAs, ghost buttons for topbar utilities.
* **Badges & Pills:** Rounded pill style (`rounded-full px-3 py-1 text-xs font-medium`).
* **Cards:** Rounded (`rounded-xl` or `rounded-2xl`), subtle drop shadow (`shadow-sm`), refined single-pixel border.
* **Modals & Dialogs:** Radix dialogs with backdrop blur.

---

## 4. Public Landing Page Structure

### 4.1 Header / Navigation
* **Left:** `</> DevTrack` logo.
* **Center:** Navigation links: `Home`, `About`, `Contact`.
* **Right:** `Login` link (with door/arrow icon) + `[👤 Sign Up]` pill button.

### 4.2 Hero Section
* **Trust Pill:** `✓ Trusted by 1000+ developers worldwide` (centered, soft blue badge).
* **Main Headline:**
  > **DevTrack - Code More,**  
  > **Manage Less**
* **Subtitle:** *"The productivity dashboard built for developers. Organize tasks, ship faster, and never miss a deadline again."*
* **CTA Button:** `Get Started Free →` (solid black rounded button with arrow).

### 4.3 Feature Showcase Grid ("Everything You Need to Track Your Projects")
* Section title + explanatory subtitle.
* **6-Card Grid (3 columns on desktop, 1 on mobile):**
  1. **Project Organization:** Folder icon. Intuitive centralized dashboard.
  2. **Task Management:** Checklist icon. Priority levels, due dates, progress.
  3. **Progress Tracking:** Line chart icon. Visual statistics, milestone charts.
  4. **Time Tracking:** Clock icon. Logged developer hours.
  5. **Code Integration:** Git branch/fork icon. Repository linkage.
  6. **Team Collaboration:** Users icon. Real-time updates and comments.

### 4.4 4-Step Process Section ("How DevTrack Works")
* Centered heading + subtitle.
* **4 Progressive Steps with Code Number Badges:**
  * **Step 1 (`</01>`):** *Sign Up & Setup* (Rocket icon in circular badge)
  * **Step 2 (`</02>`):** *Create Projects* (Clipboard icon)
  * **Step 3 (`</03>`):** *Track Tasks* (Edit / Pencil icon)
  * **Step 4 (`</04>`):** *Monitor Progress* (Bar chart icon)

### 4.5 Why Developers Choose DevTrack (Core Value Propositions)
* Centered heading: **"Why Developers Choose DevTrack"**
* Subtitle: *"The features and support designed to boost your productivity and workflow."*
* **4 Value Cards in a Grid:**
  1. **Blazing Fast:** (Blue Rocket icon) *"Optimized performance lets you focus on coding, not waiting."*
  2. **Highly Customizable:** (Blue Gears icon) *"Tailor your workflow and dashboard exactly how you like it."*
  3. **Instant Updates:** (Blue Lightning icon) *"Real-time notifications and sync keep you always in control."*
  4. **Collaborate Seamlessly:** (Blue Team icon) *"Built-in team features to share, assign, and track tasks effortlessly."*

### 4.6 Pricing Section ("Simple, Transparent Pricing")
* Centered heading: **"Simple, Transparent Pricing"**
* Subtitle: *"Choose the perfect plan for your development workflow"*
* **Billing Period Toggle:** Pill switch `[Monthly] [Yearly Save 20%]`.
* **3 Pricing Tier Cards:**
  1. **Free Tier ($0/month):**
     * Subtitle: *"Perfect for individual developers"*
     * Action: `Get Started` button (outline/light button).
     * Included features (`✓` green check): Up to 3 projects, Up to 10 tasks per project.
     * Excluded features (`✕` gray cross): Priority support, Custom fields, API access.
  2. **Pro Tier ($12/month) — Most Popular:**
     * Highlight: Top-right `Most Popular` black pill badge, darker stroke.
     * Subtitle: *"For serious developers and small teams"*
     * Action: `Upgrade Now` (solid black button).
     * Included features: Unlimited projects, Unlimited tasks, Custom fields.
     * Excluded features: Advanced analytics, API access, White-label options.
  3. **Enterprise Tier ($49/month):**
     * Subtitle: *"For development teams and agencies"*
     * Action: `Contact Sales` button.
     * Included features: Everything in Pro, Unlimited team members, Custom integrations, SSO authentication.
* **Enterprise Inquiry Note:** *"Need a custom plan for your enterprise? Contact our sales team"*

### 4.7 Interstitial Call-to-Action
* Centered prompt: *"Ready to boost your productivity?"*
* Button: `Sign Up Right Now` (solid dark rounded button).

### 4.8 Social Proof & Testimonials ("What Developers Say About DevTrack")
* Heading: **"What Developers Say About DevTrack"**
* Subtitle: *"Join thousands of developers who have **leveled up** their project management with DevTrack."*
* **6-Card Testimonial Grid (3 columns x 2 rows):**
  * Each card includes: 5 gold stars (`★★★★★`), quotation, circular avatar badge with developer initials, name, and company/title:
    1. **Sarah Chen** (Full Stack Developer at TechStart Inc. - Avatar `SC`): *"DevTrack completely transformed how I manage my side projects. The task tracking and time management features help me stay organized and productive."*
    2. **Mike Rodriguez** (Software Engineer at Innovation Labs - Avatar `MR`): *"As a freelance developer, DevTrack helps me keep all my client projects organized. The progress tracking gives my clients confidence in my work."*
    3. **Alex Thompson** (Frontend Developer at Creative Solutions - Avatar `AT`): *"The clean interface and intuitive design make project management effortless. I can focus on coding instead of worrying about organization."*
    4. **Elena Rostova** (DevOps Lead at CloudScale): *"DevTrack's integration capabilities and team collaboration features have streamlined our development workflow significantly."*
    5. **David Kim** (Engineering Manager at FinTech Core): *"The analytics and reporting features give me insights into my productivity patterns. It's helped me optimize my development process."*
    6. **Priya Patel** (Senior Architect at NextGen Apps): *"Managing multiple projects used to be chaos. DevTrack brought order to my workflow and improved my delivery timelines."*

### 4.9 Frequently Asked Questions (FAQ)
* Centered heading: **"Frequently Asked Questions"**
* Subtitle: *"Everything you need to know about DevTrack. Can't find what you're looking for? Contact our support team."*
* **Interactive Accordion List:**
  * **Q1:** *What is DevTrack and how does it help developers?* (Open state shown with up chevron `^`)
    * Answer: *"DevTrack is a comprehensive project management tool designed specifically for developers. It helps you organize your coding projects, track tasks, monitor progress, and improve productivity with features like time tracking, code integration, and team collaboration."*
  * **Q2:** *Is DevTrack free to use?* (Collapsed state with down chevron `v`)
  * **Q3:** *Can I integrate DevTrack with my existing tools?* (Collapsed state with down chevron `v`)
  * **Q4:** *How secure is my project data?* (Collapsed state with down chevron `v`)
* **Support Prompt Below FAQ:**
  * Subtitle: *"Still have questions?"*
  * Button: `Contact Support` (solid dark rounded button).

### 4.10 Community Call-to-Action ("Join Our Community")
* Icon: Blue Users / Team icon centered (`text-blue-600`).
* Headline: **"Join Our Community"**
* Subtitle: *"Connect with developers, share your projects, and grow your network."*
* Button: `Visit Community` (solid dark rounded button).

### 4.11 Dark Master Footer
* **Background:** Deep Navy / Slate (`bg-slate-950` / `bg-[#0B0F19]` / text in `text-slate-400`).
* **Multi-Column Layout:**
  * **Brand Column (Left):**
    * Logo: `</> DevTrack` (blue code brackets `</>` + bold white `DevTrack`).
    * Tagline: *"The ultimate project management tool for developers. Track tasks, manage deadlines, and boost productivity."*
  * **Navigation Links Column:**
    * Heading: `Links` (white bold).
    * Links: `Home`, `Dashboard`, `About`, `Contact`.
  * **Legal Column:**
    * Heading: `Legal` (white bold).
    * Links: `Privacy Policy`, `Terms`.
  * **Social Media Column (Right):**
    * Heading: `Social` (white bold).
    * Icons: GitHub, LinkedIn, Twitter/X.
* **Bottom Sub-Footer:**
  * Full-width divider line (`border-t border-slate-800`).
  * Copyright notice: `© 2025 DevTrack. All rights reserved.`

### 4.12 Trust / Value Badges
* Bottom pill row:
  * `✓ Free Plan Available`
  * `✓ Track your progress with ease`
  * `✓ Setup in 2 Minutes`

---

## 5. Authenticated Dashboard Layout

### 5.1 Top Navigation Bar
* **Left:** Sidebar collapse toggle + View Title / Breadcrumb (`Dashboard`).
* **Right:**
  * `+ New Project` button (`bg-slate-900 text-white`).
  * Notification Bell with unread counter badge (e.g. `3`).
  * Light / Dark Mode Toggle (`Sun` / `Moon` icons).
  * User Avatar circle (`KK`).

### 5.2 Persistent Left Sidebar
* **Top:** Logo `</> DevTrack`.
* **Section 1: Navigation**
  * `Overview` (Active state with light gray pill background)
  * `Projects` (with numerical counter badge e.g. `1`)
  * `Tasks` (with numerical counter badge e.g. `1`)
  * `Calendar`
  * `Analytics`
* **Section 2: Account**
  * `Profile`
  * `Settings`
* **Bottom:** User Account Mini Card
  * Circular avatar with initial (e.g., `N`), full name ("Ken Kaneki"), email ("ken@kaneki.com").

### 5.3 Main Dashboard View
* **Welcome Banner:**
  * Greeting: `"Welcome back, [Name]!"`
  * Subtitle: `"Here's an overview of your projects and tasks."`
  * Action: `+ New Project` button.
* **Metric Overview (4 Stat Cards):**
  1. **Total Projects:** Count + delta indicator (`+2 this month`) + Blue Folder icon.
  2. **Active Tasks:** Count + delta indicator (`+1 this week`) + Green Checkbox icon.
  3. **Hours Logged:** Count + delta indicator (`+24 this week`) + Purple Clock icon.
  4. **Completion Rate:** Percentage + delta indicator (`+5% vs last month`) + Orange Trend icon.
* **Dual-Column Lower Grid:**
  * **Left Column — Recent Projects:**
    * Header with `"View All"` link.
    * Project Card: Title, Status badge (e.g. `planning`), Task completion ratio (`0/1 tasks completed`), Deadline (`No deadline`), Visual Progress Bar (`0%`).
  * **Right Column — Recent Activity:**
    * Chronological timeline items with action icon, description (e.g., *"Updated task Nisi quia architecto in Helen Mcfarland"*), and relative timestamp.
* **Quick Actions Row:** Shortcuts for rapid creation and management.