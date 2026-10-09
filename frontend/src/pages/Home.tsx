import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Folder,
  GitBranch,
  LineChart,
  Rocket,
  Settings,
  Users,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'

export function Home() {
  const [isYearly, setIsYearly] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const faqs = [
    {
      q: 'What is DevTrack and how does it help developers?',
      a: 'DevTrack is a comprehensive project management tool designed specifically for developers. It helps you organize your coding projects, track tasks, monitor progress, and improve productivity with features like time tracking, code integration, and team collaboration.',
    },
    {
      q: 'Is DevTrack free to use?',
      a: 'Yes! DevTrack offers a generous free tier that includes up to 3 projects and 10 tasks per project with full access to standard boards.',
    },
    {
      q: 'Can I integrate DevTrack with my existing tools?',
      a: 'Absolutely. DevTrack connects seamlessly with GitHub, GitLab, and other Git providers to link commits and issues directly into your workspace.',
    },
    {
      q: 'How secure is my project data?',
      a: 'Security is paramount. DevTrack enforces JWT-based authentication, encrypted data storage, and strict role-based access control.',
    },
  ]

  const testimonials = [
    {
      name: 'Sarah Chen',
      role: 'Full Stack Developer at TechStart Inc.',
      avatar: 'SC',
      quote:
        'DevTrack completely transformed how I manage my side projects. The task tracking and time management features help me stay organized and productive.',
    },
    {
      name: 'Mike Rodriguez',
      role: 'Software Engineer at Innovation Labs',
      avatar: 'MR',
      quote:
        'As a freelance developer, DevTrack helps me keep all my client projects organized. The progress tracking gives my clients confidence in my work.',
    },
    {
      name: 'Alex Thompson',
      role: 'Frontend Developer at Creative Solutions',
      avatar: 'AT',
      quote:
        'The clean interface and intuitive design make project management effortless. I can focus on coding instead of worrying about organization.',
    },
    {
      name: 'Elena Rostova',
      role: 'DevOps Lead at CloudScale',
      avatar: 'ER',
      quote:
        "DevTrack's integration capabilities and team collaboration features have streamlined our development workflow significantly.",
    },
    {
      name: 'David Kim',
      role: 'Engineering Manager at FinTech Core',
      avatar: 'DK',
      quote:
        "The analytics and reporting features give me insights into my productivity patterns. It's helped me optimize my development process.",
    },
    {
      name: 'Priya Patel',
      role: 'Senior Architect at NextGen Apps',
      avatar: 'PP',
      quote:
        'Managing multiple projects used to be chaos. DevTrack brought order to my workflow and improved my delivery timelines.',
    },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 selection:bg-blue-100">
      <Navbar />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
          <div className="mx-auto max-w-4xl px-6 text-center sm:px-8">
            {/* Trust Pill Badge */}
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-4 py-1.5 text-xs font-medium text-blue-700 shadow-sm backdrop-blur-sm">
              <Check className="h-3.5 w-3.5 text-blue-600" />
              <span>Trusted by 1000+ developers worldwide</span>
            </div>

            {/* Main Title */}
            <h1 className="mt-8 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl sm:leading-tight">
              DevTrack – Code More,
              <br />
              <span className="text-slate-900">Manage Less</span>
            </h1>

            {/* Subtitle */}
            <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600 sm:text-xl">
              The productivity dashboard built for developers. Organize tasks,
              ship faster, and never miss a deadline again.
            </p>

            {/* CTA */}
            <div className="mt-10 flex items-center justify-center gap-4">
              <Link to="/register">
                <Button size="lg" className="rounded-xl px-8 shadow-md">
                  Get Started Free
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link to="/dashboard">
                <Button size="lg" variant="outline" className="rounded-xl px-6">
                  Live Preview
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* FEATURES GRID ("Everything You Need") */}
        <section id="about" className="py-20 bg-white border-y border-slate-100">
          <div className="mx-auto max-w-7xl px-6 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Everything You Need to Track Your Projects
              </h2>
              <p className="mt-4 text-base text-slate-600">
                DevTrack provides all the tools you need to manage your development
                projects efficiently and boost your productivity.
              </p>
            </div>

            <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Folder,
                  title: 'Project Organization',
                  desc: 'Organize all your development projects in one centralized dashboard with intuitive categorization.',
                },
                {
                  icon: CheckSquare,
                  title: 'Task Management',
                  desc: 'Create, assign, and track tasks with priority levels, due dates, and progress monitoring.',
                },
                {
                  icon: LineChart,
                  title: 'Progress Tracking',
                  desc: 'Visualize your development progress with charts, statistics, and milestone tracking.',
                },
                {
                  icon: Clock,
                  title: 'Time Tracking',
                  desc: 'Track time spent on tasks and projects to optimize your workflow and improve estimates.',
                },
                {
                  icon: GitBranch,
                  title: 'Code Integration',
                  desc: 'Link commits, branches, and pull requests directly to tasks for seamless contextual tracking.',
                },
                {
                  icon: Users,
                  title: 'Team Collaboration',
                  desc: 'Collaborate with team members through comments, assignments, and real-time activity updates.',
                },
              ].map((feature, i) => (
                <Card
                  key={i}
                  className="rounded-2xl border-slate-100 shadow-sm hover:shadow-md transition-shadow p-6 text-center"
                >
                  <CardContent className="p-0 flex flex-col items-center">
                    <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <feature.icon className="h-6 w-6" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">
                      {feature.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-500">
                      {feature.desc}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 4-STEP PROCESS ("How DevTrack Works") */}
        <section className="py-20 bg-slate-50">
          <div className="mx-auto max-w-7xl px-6 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                How DevTrack Works
              </h2>
              <p className="mt-4 text-base text-slate-600">
                Get started with DevTrack in four simple steps and transform how you
                manage your development projects.
              </p>
            </div>

            <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Rocket,
                  title: 'Sign Up & Setup',
                  desc: 'Create your account and set up your developer profile in minutes. Connect your favorite tools.',
                },
                {
                  icon: Folder,
                  title: 'Create Projects',
                  desc: 'Add your development projects with descriptions, technologies, and goals. Organize by priority.',
                },
                {
                  icon: CheckSquare,
                  title: 'Track Tasks',
                  desc: 'Break down projects into manageable tasks. Set deadlines, priorities, and track progress.',
                },
                {
                  icon: BarChart3,
                  title: 'Monitor Progress',
                  desc: 'View detailed analytics, time tracking, and progress reports to optimize your workflow.',
                },
              ].map((step, i) => (
                <div key={i} className="flex flex-col items-center text-center">
                  <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-blue-600 shadow-sm">
                    <step.icon className="h-7 w-7" />
                  </div>
                  <h3 className="mt-6 text-lg font-semibold text-slate-900">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WHY DEVELOPERS CHOOSE DEVTRACK */}
        <section className="py-20 bg-white border-y border-slate-100">
          <div className="mx-auto max-w-7xl px-6 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Why Developers Choose DevTrack
              </h2>
              <p className="mt-4 text-base text-slate-600">
                The features and support designed to boost your productivity and
                workflow.
              </p>
            </div>

            <div className="mt-16 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Rocket,
                  title: 'Blazing Fast',
                  desc: 'Optimized performance lets you focus on coding, not waiting.',
                },
                {
                  icon: Settings,
                  title: 'Highly Customizable',
                  desc: 'Tailor your workflow and dashboard exactly how you like it.',
                },
                {
                  icon: Zap,
                  title: 'Instant Updates',
                  desc: 'Real-time notifications and sync keep you always in control.',
                },
                {
                  icon: Users,
                  title: 'Collaborate Seamlessly',
                  desc: 'Built-in team features to share, assign, and track tasks effortlessly.',
                },
              ].map((item, i) => (
                <Card
                  key={i}
                  className="rounded-2xl border-slate-100 p-6 text-center shadow-sm"
                >
                  <CardContent className="p-0 flex flex-col items-center">
                    <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <item.icon className="h-6 w-6" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-500">
                      {item.desc}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* PRICING SECTION */}
        <section className="py-20 bg-slate-50">
          <div className="mx-auto max-w-7xl px-6 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Simple, Transparent Pricing
              </h2>
              <p className="mt-4 text-base text-slate-600">
                Choose the perfect plan for your development workflow
              </p>

              {/* Billing Toggle */}
              <div className="mt-8 inline-flex items-center rounded-full bg-slate-200/80 p-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setIsYearly(false)}
                  className={`rounded-full px-4 py-1.5 transition-all ${!isYearly ? 'bg-slate-900 text-white shadow' : 'text-slate-600'
                    }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setIsYearly(true)}
                  className={`rounded-full px-4 py-1.5 transition-all ${isYearly ? 'bg-slate-900 text-white shadow' : 'text-slate-600'
                    }`}
                >
                  Yearly <span className="text-emerald-600 font-semibold">Save 20%</span>
                </button>
              </div>
            </div>

            {/* 3 Pricing Cards */}
            <div className="mt-16 grid grid-cols-1 gap-8 lg:grid-cols-3 max-w-6xl mx-auto items-stretch">
              {/* Free Tier */}
              <Card className="rounded-2xl border-slate-200 p-8 flex flex-col justify-between">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">Free</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-slate-900">$0</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Perfect for individual developers
                  </p>
                  <Button variant="outline" className="mt-6 w-full rounded-xl">
                    Get Started
                  </Button>
                  <ul className="mt-8 space-y-3 text-xs text-slate-600">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      Up to 3 projects
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      Up to 10 tasks per project
                    </li>
                  </ul>
                </div>
              </Card>

              {/* Pro Tier (Most Popular) */}
              <Card className="relative rounded-2xl border-2 border-slate-900 p-8 shadow-lg flex flex-col justify-between">
                <div className="absolute -top-3.5 right-6 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white uppercase tracking-wider">
                  Most Popular
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900">Pro</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-slate-900">
                      ${isYearly ? '10' : '12'}
                    </span>
                    <span className="text-xs text-slate-500">/month</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    For serious developers and small teams
                  </p>
                  <Button className="mt-6 w-full rounded-xl shadow-md">
                    Upgrade Now
                  </Button>
                  <ul className="mt-8 space-y-3 text-xs text-slate-600">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      Unlimited projects
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      Unlimited tasks
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      Custom fields
                    </li>
                  </ul>
                </div>
              </Card>

              {/* Enterprise Tier */}
              <Card className="rounded-2xl border-slate-200 p-8 flex flex-col justify-between">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">Enterprise</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-slate-900">
                      ${isYearly ? '39' : '49'}
                    </span>
                    <span className="text-xs text-slate-500">/month</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    For development teams and agencies
                  </p>
                  <Button variant="outline" className="mt-6 w-full rounded-xl">
                    Contact Sales
                  </Button>
                  <ul className="mt-8 space-y-3 text-xs text-slate-600">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      Everything in Pro
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      Unlimited team members
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-emerald-600" />
                      Custom integrations & SSO
                    </li>
                  </ul>
                </div>
              </Card>
            </div>

            <p className="mt-12 text-center text-xs text-slate-500">
              Need a custom plan for your enterprise?{' '}
              <a href="#contact" className="font-semibold text-slate-900 underline">
                Contact our sales team
              </a>
            </p>
          </div>
        </section>

        {/* INTERSTITIAL CTA */}
        <section className="py-16 bg-white border-y border-slate-100 text-center">
          <p className="text-sm font-medium text-slate-600">
            Ready to boost your productivity?
          </p>
          <div className="mt-4">
            <Link to="/register">
              <Button size="lg" className="rounded-xl px-8 shadow-sm">
                Sign Up Right Now
              </Button>
            </Link>
          </div>
        </section>

        {/* TESTIMONIALS */}
        <section className="py-20 bg-slate-50">
          <div className="mx-auto max-w-7xl px-6 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                What Developers Say About DevTrack
              </h2>
              <p className="mt-4 text-base text-slate-600">
                Join thousands of developers who have{' '}
                <span className="text-blue-600 font-semibold">leveled up</span> their
                project management with DevTrack.
              </p>
            </div>

            <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((t, i) => (
                <Card
                  key={i}
                  className="rounded-2xl border-slate-100 p-6 shadow-sm flex flex-col justify-between"
                >
                  <CardContent className="p-0">
                    <div className="flex gap-1 text-amber-400 text-base mb-4">
                      {'★'.repeat(5)}
                    </div>
                    <p className="text-sm leading-relaxed text-slate-600 italic">
                      "{t.quote}"
                    </p>
                    <div className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                        {t.avatar}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {t.name}
                        </div>
                        <div className="text-xs text-slate-500">{t.role}</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ ACCORDION */}
        <section id="faq" className="py-20 bg-white border-y border-slate-100">
          <div className="mx-auto max-w-3xl px-6 sm:px-8">
            <div className="text-center">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Frequently Asked Questions
              </h2>
              <p className="mt-4 text-base text-slate-600">
                Everything you need to know about DevTrack. Can't find what you're
                looking for? Contact our support team.
              </p>
            </div>

            <div className="mt-12 space-y-4">
              {faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="flex w-full items-center justify-between p-5 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    {openFaq === idx ? (
                      <ChevronUp className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    )}
                  </button>
                  {openFaq === idx && (
                    <div className="border-t border-slate-100 bg-slate-50/50 p-5 text-sm leading-relaxed text-slate-600">
                      {faq.a}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-10 text-center">
              <p className="text-xs text-slate-500">Still have questions?</p>
              <Button variant="outline" size="sm" className="mt-3 rounded-lg">
                Contact Support
              </Button>
            </div>
          </div>
        </section>

        {/* JOIN OUR COMMUNITY */}
        <section className="py-20 bg-slate-50 text-center">
          <div className="mx-auto max-w-2xl px-6">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4">
              <Users className="h-7 w-7" />
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Join Our Community
            </h2>
            <p className="mt-3 text-sm text-slate-600">
              Connect with developers, share your projects, and grow your network.
            </p>
            <div className="mt-8">
              <Button size="lg" className="rounded-xl px-8 shadow-sm">
                Visit Community
              </Button>
            </div>
          </div>
        </section>

        {/* BOTTOM BENEFIT PILLS */}
        <div className="py-8 bg-white border-t border-slate-100">
          <div className="mx-auto max-w-4xl px-6 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-slate-700">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Free Plan Available
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Track your progress with ease
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Setup in 2 Minutes
            </span>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
