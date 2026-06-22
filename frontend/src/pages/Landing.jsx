import { Link } from 'react-router-dom'
import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import { Shield, Zap, Clock, BarChart3, CheckCircle, ArrowRight, TrendingUp, Lock, FileText, Users, ArrowUpRight } from 'lucide-react'
import { staggerContainer, staggerItem, sectionReveal, floatingCard, floatingCardDelayed } from '../utils/animations'

const WORKFLOW_STEPS = [
  { step: '01', label: 'Submit',   desc: 'File a claim in under 3 minutes',           icon: FileText,    color: 'text-blue-600',    bg: 'bg-blue-50'    },
  { step: '02', label: 'Review',   desc: 'Officers verify and assess your claim',      icon: Shield,      color: 'text-amber-600',   bg: 'bg-amber-50'   },
  { step: '03', label: 'Analyze',  desc: 'Automated risk and fraud detection',         icon: BarChart3,   color: 'text-violet-600',  bg: 'bg-violet-50'  },
  { step: '04', label: 'Settle',   desc: 'Approved claims are settled promptly',       icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50' },
]

const FEATURES = [
  { icon: Zap,        title: 'Instant Processing',    desc: 'Claims auto-route through the workflow the moment they\'re filed. No bottlenecks.' },
  { icon: Shield,     title: 'Fraud Detection',       desc: 'Rule-based risk engine flags anomalies before they reach your officers.' },
  { icon: Clock,      title: 'Real-time Tracking',    desc: 'Every status change is logged. Customers and officers always know exactly where things stand.' },
  { icon: BarChart3,  title: 'Executive Analytics',   desc: 'Platform-wide dashboards with claim distribution, approval rates, and officer performance.' },
  { icon: Users,      title: 'Role-Based Access',     desc: 'Customers, officers, and admins each see exactly what they need — nothing more.' },
  { icon: Lock,       title: 'Enterprise Security',   desc: 'Bank-grade auth, encrypted data at rest, full audit trail for every action.' },
]

const STATS = [
  { value: '2M+',    label: 'Claims processed'   },
  { value: '< 48h',  label: 'Average resolution' },
  { value: '99.9%',  label: 'Platform uptime'    },
  { value: '94%',    label: 'Customer satisfaction'},
]

function Section({ children, className = '' }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  return (
    <motion.section
      ref={ref}
      initial="initial"
      animate={inView ? 'animate' : 'initial'}
      variants={sectionReveal}
      className={className}
    >
      {children}
    </motion.section>
  )
}

export default function Landing() {
  const heroRef = useRef(null)

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>

      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-xl border-b border-surface-200">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-[8px] bg-surface-950 flex items-center justify-center">
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                <path d="M1.5 6.5L5 10L11.5 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-[15px] font-bold text-surface-950" style={{ letterSpacing: '-0.02em' }}>ClaimX</span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm">
            {['Features', 'How it Works', 'Pricing'].map(link => (
              <a key={link} href="#" className="text-surface-500 hover:text-surface-900 transition-colors font-medium">
                {link}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Link to="/login" className="text-sm font-medium text-surface-600 hover:text-surface-900 transition-colors px-3 py-1.5 rounded-[8px] hover:bg-surface-100">
              Sign In
            </Link>
            <Link to="/register" className="btn-primary text-sm py-1.5 px-3.5">
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section ref={heroRef} className="relative pt-24 pb-20 px-6 overflow-hidden">
        {/* Subtle background grid */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(rgba(228,228,231,0.4) 1px, transparent 1px),
              linear-gradient(90deg, rgba(228,228,231,0.4) 1px, transparent 1px)
            `,
            backgroundSize: '48px 48px',
          }}
        />
        <div className="absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-white to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-white to-transparent pointer-events-none" />

        <div className="relative max-w-4xl mx-auto text-center">
          {/* Pill badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold mb-8 border border-surface-200 bg-white text-surface-700 shadow-sm"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-accent-500 animate-pulse-dot" />
            Enterprise Insurance Platform · Trusted by 50,000+ policyholders
          </motion.div>

          {/* H1 */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="text-[56px] sm:text-[68px] font-extrabold text-surface-950 leading-none mb-6"
            style={{ letterSpacing: '-0.04em', lineHeight: '1.02' }}
          >
            Insurance claims,
            <br />
            <span className="gradient-text">finally resolved.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="text-lg text-surface-500 mb-10 max-w-2xl mx-auto leading-relaxed"
          >
            ClaimX eliminates manual processing delays with an intelligent, cloud-native platform
            that tracks every claim from submission to settlement — in real time.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.38 }}
            className="flex flex-wrap gap-3 justify-center"
          >
            <Link to="/register" className="btn-primary px-6 py-2.5 text-sm">
              Start For Free
              <ArrowRight size={15} />
            </Link>
            <Link to="/login" className="btn-secondary px-6 py-2.5 text-sm">
              Sign In to Dashboard
            </Link>
          </motion.div>

          {/* Trust indicators */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55 }}
            className="flex flex-wrap items-center justify-center gap-6 mt-10"
          >
            {[
              { icon: CheckCircle, label: 'No credit card required' },
              { icon: Lock,        label: 'SOC 2 Compliant'         },
              { icon: Shield,      label: 'GDPR Ready'              },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-1.5 text-xs text-surface-400 font-medium">
                <Icon size={13} className="text-accent-500" strokeWidth={2} />
                {label}
              </div>
            ))}
          </motion.div>
        </div>

        {/* Floating UI cards preview */}
        <div className="relative max-w-3xl mx-auto mt-20 h-48 hidden md:block">
          <motion.div
            variants={floatingCard}
            animate="animate"
            className="absolute left-0 top-4 bg-white rounded-xl border border-surface-200 p-4 w-52"
            style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.08)' }}
          >
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-7 h-7 rounded-lg bg-accent-50 flex items-center justify-center">
                <CheckCircle size={14} className="text-accent-600" />
              </div>
              <div>
                <p className="text-xs font-semibold text-surface-900 leading-tight">Claim Approved</p>
                <p className="text-[10px] text-surface-400">CLM-2024-08741</p>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-surface-400">Approved amount</span>
              <span className="text-sm font-bold text-accent-600">$12,400</span>
            </div>
          </motion.div>

          <motion.div
            variants={floatingCardDelayed}
            animate="animate"
            className="absolute left-1/2 -translate-x-1/2 -top-2 bg-white rounded-xl border border-surface-200 p-4 w-60"
            style={{ boxShadow: '0 12px 40px rgba(0,0,0,0.10)' }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-surface-900">Claim Progress</span>
              <span className="text-[10px] text-surface-400">Step 3 / 5</span>
            </div>
            <div className="w-full h-1.5 bg-surface-100 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-primary-600 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: '60%' }}
                transition={{ delay: 0.8, duration: 0.8, ease: [0, 0, 0.2, 1] }}
              />
            </div>
            <div className="flex justify-between mt-2">
              <span className="text-[10px] text-surface-400">Verification</span>
              <span className="text-[10px] text-primary-600 font-semibold">In Progress</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 }}
            className="absolute right-0 top-8 bg-white rounded-xl border border-surface-200 p-4 w-48"
            style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.08)' }}
          >
            <p className="text-[10px] font-semibold text-surface-500 uppercase tracking-widest mb-2">Platform Stats</p>
            {[
              { label: 'Active Claims', value: '1,247' },
              { label: 'Resolved Today', value: '84'   },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between items-center py-1">
                <span className="text-[11px] text-surface-500">{label}</span>
                <span className="text-[11px] font-bold text-surface-900">{value}</span>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Stats bar */}
      <Section className="py-16 px-6 border-y border-surface-100 bg-surface-50">
        <div className="max-w-4xl mx-auto">
          <motion.div
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, margin: '-50px' }}
            className="grid grid-cols-2 md:grid-cols-4 gap-8"
          >
            {STATS.map(({ value, label }) => (
              <motion.div key={label} variants={staggerItem} className="text-center">
                <p className="text-3xl font-extrabold text-surface-950 mb-1" style={{ letterSpacing: '-0.04em' }}>{value}</p>
                <p className="text-sm text-surface-500">{label}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </Section>

      {/* Workflow */}
      <Section className="py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold text-primary-600 uppercase tracking-widest mb-3" style={{ letterSpacing: '0.12em' }}>
              How It Works
            </p>
            <h2 className="text-[36px] font-extrabold text-surface-950 mb-4" style={{ letterSpacing: '-0.03em' }}>
              From submission to settlement
            </h2>
            <p className="text-surface-500 max-w-lg mx-auto">
              Every claim follows a transparent, auditable workflow. Nothing falls through the cracks.
            </p>
          </div>

          <motion.div
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, margin: '-40px' }}
            className="grid grid-cols-2 md:grid-cols-4 gap-5 relative"
          >
            {/* Connector lines (desktop) */}
            <div className="hidden md:block absolute top-8 left-[12.5%] right-[12.5%] h-px bg-surface-200" />

            {WORKFLOW_STEPS.map(({ step, label, desc, icon: Icon, color, bg }) => (
              <motion.div
                key={step}
                variants={staggerItem}
                className="relative bg-white rounded-xl border border-surface-200 p-5 flex flex-col gap-3"
                style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
              >
                <div className={`w-10 h-10 rounded-[10px] ${bg} flex items-center justify-center`}>
                  <Icon size={18} className={color} strokeWidth={1.8} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-surface-400 mb-1" style={{ letterSpacing: '0.08em' }}>{step}</p>
                  <h3 className="text-sm font-semibold text-surface-900 mb-1">{label}</h3>
                  <p className="text-xs text-surface-500 leading-relaxed">{desc}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </Section>

      {/* Features */}
      <Section className="py-24 px-6 bg-surface-50 border-y border-surface-100">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold text-primary-600 uppercase tracking-widest mb-3" style={{ letterSpacing: '0.12em' }}>
              Platform Features
            </p>
            <h2 className="text-[36px] font-extrabold text-surface-950 mb-4" style={{ letterSpacing: '-0.03em' }}>
              Built for enterprise. <span className="gradient-text">Designed for humans.</span>
            </h2>
            <p className="text-surface-500 max-w-xl mx-auto">
              Everything you need to automate, track, and resolve insurance claims at scale.
            </p>
          </div>

          <motion.div
            variants={staggerContainer}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, margin: '-40px' }}
            className="grid md:grid-cols-3 gap-4"
          >
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <motion.div
                key={title}
                variants={staggerItem}
                whileHover={{ y: -2, transition: { duration: 0.15 } }}
                className="bg-white rounded-xl border border-surface-200 p-6 group"
                style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
              >
                <div className="w-9 h-9 rounded-[10px] bg-surface-100 flex items-center justify-center mb-4 group-hover:bg-primary-50 transition-colors duration-200">
                  <Icon size={17} className="text-surface-600 group-hover:text-primary-600 transition-colors duration-200" strokeWidth={1.8} />
                </div>
                <h3 className="text-sm font-semibold text-surface-900 mb-2">{title}</h3>
                <p className="text-sm text-surface-500 leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </Section>

      {/* CTA */}
      <Section className="py-24 px-6">
        <div className="max-w-3xl mx-auto">
          <div
            className="rounded-2xl p-12 text-center relative overflow-hidden"
            style={{ background: '#09090B' }}
          >
            {/* Subtle grid overlay */}
            <div
              className="absolute inset-0 pointer-events-none opacity-[0.06]"
              style={{
                backgroundImage: `linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)`,
                backgroundSize: '48px 48px',
              }}
            />
            <div className="relative">
              <p className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-4" style={{ letterSpacing: '0.12em' }}>
                Get Started Today
              </p>
              <h2 className="text-[32px] font-extrabold text-white mb-4 leading-tight" style={{ letterSpacing: '-0.03em' }}>
                Ready to modernize your claims?
              </h2>
              <p className="text-white/50 mb-8 text-base leading-relaxed">
                Join thousands of policyholders and officers already using ClaimX.
              </p>
              <div className="flex flex-wrap gap-3 justify-center">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 bg-white text-surface-950 px-6 py-2.5 rounded-[10px] text-sm font-semibold hover:bg-surface-100 transition-all hover:-translate-y-0.5"
                  style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.3)' }}
                >
                  Create Free Account <ArrowRight size={15} />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 border border-white/20 text-white px-6 py-2.5 rounded-[10px] text-sm font-medium hover:bg-white/10 transition-all"
                >
                  Sign In
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* Footer */}
      <footer className="border-t border-surface-100 py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-[6px] bg-surface-950 flex items-center justify-center">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                <path d="M1 5L3.5 7.5L9 2" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span className="text-sm font-semibold text-surface-700">ClaimX</span>
          </div>
          <p className="text-xs text-surface-400">© 2024 ClaimX Insurance Platform. All rights reserved.</p>
          <div className="flex gap-5 text-xs text-surface-400">
            <a href="#" className="hover:text-surface-700 transition-colors">Privacy</a>
            <a href="#" className="hover:text-surface-700 transition-colors">Terms</a>
            <a href="#" className="hover:text-surface-700 transition-colors">Security</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
