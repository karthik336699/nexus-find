import { useState, type FormEvent } from 'react';
import { Check, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, User } from 'lucide-react';

interface Props { onLogin: (event: FormEvent<HTMLFormElement>, mode: 'login' | 'register') => void; status: string }

export default function AuthScreen({ onLogin, status }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  return <main className="auth-shell">
    <section className="auth-brand">
      <div className="auth-logo"><span>N</span><b>Nexus Find</b></div>
      <div className="auth-story"><p className="auth-kicker">RECOVERY, WITH TRUST</p><h1>Bring lost things<br/>back to their people.</h1><p>One secure workspace for intelligent matches, private ownership checks, coordinated recovery, and complete audit trails.</p>
        <div className="auth-trust"><div><ShieldCheck/><span><b>Protected evidence</b><small>Private by design</small></span></div><div><Check/><span><b>Verified recovery</b><small>Human-approved handovers</small></span></div></div>
      </div><span className="auth-footer">© 2026 Nexus Find · Secure recovery network</span>
    </section>
    <section className="auth-panel"><div className="auth-card">
      <div className="auth-mobile-logo"><span>N</span><b>Nexus Find</b></div>
      <div className="auth-tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign in</button><button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Create account</button></div>
      <div className="auth-heading"><p>WELCOME TO NEXUS</p><h2>{mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}</h2><span>{mode === 'login' ? 'Continue your recovery journey securely.' : 'Join the secure lost-and-found network.'}</span></div>
      <form className="auth-form" onSubmit={event => onLogin(event, mode)}>
        {mode === 'register' && <label><span>Full name</span><div className="auth-input"><User/><input name="name" required minLength={2} placeholder="Alex Morgan"/></div></label>}
        <label><span>Email address</span><div className="auth-input"><Mail/><input name="email" required type="email" defaultValue="owner@nexus.demo" placeholder="you@example.com"/></div></label>
        <label><span>Password</span><div className="auth-input"><LockKeyhole/><input name="password" required minLength={10} type={showPassword ? 'text' : 'password'} defaultValue="NexusDemo!2026" placeholder="Enter your password"/><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff/> : <Eye/>}</button></div></label>
        {mode === 'login' && <div className="auth-options"><label><input type="checkbox" defaultChecked/> Remember me</label><button type="button">Forgot password?</button></div>}
        <button className="auth-submit" type="submit" disabled={status === 'Signing in…'}>{status === 'Signing in…' ? 'Signing in…' : mode === 'login' ? 'Sign in securely' : 'Create account'}</button>
        {status && status !== 'Signing in…' && <p className="auth-error">{status}</p>}
      </form>
      <div className="auth-divider"><span/>Protected demo account<span/></div><p className="demo-hint"><b>Demo:</b> owner@nexus.demo · NexusDemo!2026</p>
    </div></section>
  </main>;
}
