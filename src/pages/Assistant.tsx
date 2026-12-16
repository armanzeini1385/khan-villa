import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, Bot, UserRound, Play, BellRing, MailCheck, ExternalLink, MessageSquare, RotateCcw } from 'lucide-react';
import { get, post, ApiError } from '../api';
import { useApp } from '../context';
import { PageHeader, Panel, Badge, Spinner, ErrorBox, EmptyState, useToast, toneFor } from '../ui';
import { CHANNEL, faNum, formatDateTime, classNames } from '../utils';

type ChatMsg = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  bullets?: string[];
  links?: Array<{ label: string; href: string }>;
  intent?: string;
};

const INTENT_LABEL: Record<string, string> = {
  overdue_tasks: 'وظایف معوق',
  today_visits: 'جلسات امروز',
  properties: 'فایل‌های ملکی',
  customers: 'مشتریان',
  performance: 'عملکرد',
  finance: 'مالی',
  tasks: 'وظایف',
  denied: 'عدم دسترسی',
  help: 'راهنما',
};

export default function Assistant() {
  const { can } = useApp();
  const toast = useToast();
  const canAssistant = can('assistant.use');
  const canOutbox = can('outbox.view');

  const [meta, setMeta] = useState<any>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);
  const [chatError, setChatError] = useState('');

  const [auto, setAuto] = useState<any>(null);
  const [autoError, setAutoError] = useState('');
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<any>(null);

  const [outbox, setOutbox] = useState<any>(null);
  const [outboxError, setOutboxError] = useState('');
  const [channel, setChannel] = useState('');

  const idRef = useRef(1);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (canAssistant) {
      get('/api/assistant').then(setMeta).catch((e) => setChatError(e.message));
      get('/api/automation').then(setAuto).catch((e) => setAutoError(e.message));
    }
    if (canOutbox) loadOutbox();
  }, []);

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [messages, asking]);

  function loadOutbox() {
    setOutboxError('');
    get('/api/outbox').then(setOutbox).catch((e) => setOutboxError(e.message));
  }

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || asking) return;
    setChatError('');
    setInput('');
    setMessages((prev) => [...prev, { id: idRef.current++, role: 'user', text: q }]);
    setAsking(true);
    try {
      const res = await post('/api/assistant/query', { message: q });
      setMessages((prev) => [...prev, {
        id: idRef.current++, role: 'assistant', text: res.answer, bullets: res.bullets || [], links: res.links || [], intent: res.intent,
      }]);
    } catch (e: any) {
      const msg = e instanceof ApiError ? e.message : 'پرسش ناموفق بود';
      setChatError(msg);
      setMessages((prev) => [...prev, { id: idRef.current++, role: 'assistant', text: msg }]);
    } finally {
      setAsking(false);
    }
  };

  const runAutomation = async () => {
    setRunning(true);
    setAutoError('');
    try {
      const res = await post('/api/automation/run', {});
      setLastRun(res);
      toast(res.created_total ? `${faNum(res.created_total)} پیام شبیه‌سازی‌شده در صندوق خروجی ثبت شد؛ هیچ پیام واقعی ارسال نشد.` : 'مورد جدیدی برای یادآوری پیدا نشد؛ همهٔ یادآورها از قبل ثبت شده‌اند.', res.created_total ? 'success' : 'info');
      if (canOutbox) loadOutbox();
    } catch (e: any) {
      const msg = e instanceof ApiError ? e.message : 'اجرای خودکارسازی ناموفق بود';
      setAutoError(msg);
      toast(msg, 'error');
    } finally {
      setRunning(false);
    }
  };

  const runRows = lastRun ? [
    { key: 'overdue_tasks', label: 'یادآور وظایف معوق' },
    { key: 'today_visits', label: 'یادآور جلسات امروز' },
    { key: 'expiring_properties', label: 'فایل‌های نزدیک انقضا' },
    { key: 'stalled_deals', label: 'فرصت‌های راکد' },
  ] : [];

  const outboxItems = (outbox?.items || []).filter((o: any) => !channel || o.channel === channel);

  return (
    <>
      <PageHeader
        title="دستیار و خودکارسازی"
        subtitle="دستیار محلی قاعده‌محور و یادآورهای شبیه‌سازی‌شده؛ هیچ مدل بیرونی، پیامک واقعی یا سرویس خارجی فراخوانی نمی‌شود."
      />

      <div className="grid-2 assistant-grid">
        <Panel
          title={<span className="unit-title"><Sparkles size={17} /> دستیار محلی</span>}
          subtitle={meta?.note || 'پاسخ‌ها فقط از دادهٔ ساختگی همین پایگاه داده و در محدودهٔ دسترسی شما ساخته می‌شوند.'}
          className="chat-panel"
        >
          {!canAssistant ? <EmptyState title="دستیار برای نقش شما فعال نیست" icon={<Bot size={22} />} /> : (
            <>
              <div className="chat-feed" ref={feedRef}>
                {messages.length === 0 ? (
                  <div className="chat-welcome">
                    <div className="chat-welcome-icon"><Bot size={24} /></div>
                    <strong>چه کمکی می‌توانم بکنم؟</strong>
                    <p>یکی از پرسش‌های پیشنهادی زیر را انتخاب کنید یا پرسش خود را بنویسید. پاسخ‌ها قطعی و از دادهٔ نمایشی هستند.</p>
                  </div>
                ) : null}
                {messages.map((m) => (
                  <div key={m.id} className={classNames('chat-msg', m.role === 'user' ? 'from-user' : 'from-bot')}>
                    <span className="chat-avatar">{m.role === 'user' ? <UserRound size={15} /> : <Bot size={15} />}</span>
                    <div className="chat-bubble">
                      {m.role === 'assistant' && m.intent ? <span className="chat-intent">{INTENT_LABEL[m.intent] || m.intent}</span> : null}
                      <p>{m.text}</p>
                      {m.bullets && m.bullets.length > 0 ? (
                        <ul className="chat-bullets">
                          {m.bullets.map((b, i) => <li key={i}>{b}</li>)}
                        </ul>
                      ) : null}
                      {m.links && m.links.length > 0 ? (
                        <div className="chat-links">
                          {m.links.map((l) => (
                            <a key={l.href} className="chat-link" href={l.href}><ExternalLink size={13} /> {l.label}</a>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
                {asking ? (
                  <div className="chat-msg from-bot">
                    <span className="chat-avatar"><Bot size={15} /></span>
                    <div className="chat-bubble chat-typing"><span /><span /><span /></div>
                  </div>
                ) : null}
              </div>

              {chatError ? <div className="error-box chat-error" role="alert">{chatError}</div> : null}

              <div className="chat-chips">
                {(meta?.chips || []).map((c: string) => (
                  <button key={c} className="chip-btn" disabled={asking} onClick={() => ask(c)}>{c}</button>
                ))}
              </div>

              <form className="chat-form" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="مثلاً: وظایف معوق من چیست؟"
                  aria-label="متن پرسش از دستیار"
                  disabled={asking}
                />
                {messages.length > 0 ? (
                  <button type="button" className="icon-btn" title="گفت‌وگوی جدید" aria-label="گفت‌وگوی جدید" onClick={() => { setMessages([]); setChatError(''); }}>
                    <RotateCcw size={16} />
                  </button>
                ) : null}
                <button className="btn btn-primary" type="submit" disabled={asking || !input.trim()}>
                  <Send size={16} /> ارسال
                </button>
              </form>
            </>
          )}
        </Panel>

        <div className="stack">
          <Panel
            title={<span className="unit-title"><BellRing size={17} /> خودکارسازی‌های نمایشی</span>}
            subtitle={auto?.note || 'خروجی‌ها فقط در صندوق خروجی شبیه‌سازی ثبت می‌شوند.'}
            actions={auto?.can_run ? (
              <button className="btn btn-primary btn-sm" onClick={runAutomation} disabled={running}>
                <Play size={15} /> {running ? 'در حال اجرا…' : 'اجرای همهٔ یادآورها'}
              </button>
            ) : null}
          >
            {autoError ? <ErrorBox message={autoError} onRetry={() => { setAutoError(''); get('/api/automation').then(setAuto).catch((e) => setAutoError(e.message)); }} /> : null}
            {!auto && !autoError ? <Spinner /> : null}
            {auto ? (
              <>
                <div className="auto-list">
                  {(auto.jobs || []).map((j: any) => (
                    <div className="auto-job" key={j.key}>
                      <div className="auto-job-head">
                        <strong>{j.title}</strong>
                        {lastRun ? <Badge tone={Number(lastRun[j.key]) > 0 ? 'ok' : 'neutral'}>{lastRun[j.key] ? `+${faNum(lastRun[j.key])}` : 'بدون مورد جدید'}</Badge> : <Badge tone="neutral">شبیه‌سازی‌شده</Badge>}
                      </div>
                      <p>{j.description}</p>
                    </div>
                  ))}
                </div>
                {!auto.can_run ? (
                  <div className="rules-note"><span>اجرای خودکارسازی فقط برای مدیران فروش، مدیر مجموعه، نقش‌های مالی و مدیر سامانه فعال است؛ شما فقط می‌توانید فهرست آن را ببینید.</span></div>
                ) : null}
                {lastRun ? (
                  <div className="auto-result">
                    <strong>نتیجهٔ اجرای آخر — {formatDateTime(lastRun.run_at)}</strong>
                    <div className="auto-result-grid">
                      {runRows.map((r) => (
                        <div key={r.key}><span>{r.label}</span><strong>{faNum(lastRun[r.key] || 0)}</strong></div>
                      ))}
                      <div><span>مجموع ثبت‌شده</span><strong>{faNum(lastRun.created_total || 0)}</strong></div>
                    </div>
                    <small>یادآورهای تکراری با کلید یکتا دوباره ثبت نمی‌شوند؛ اجرای مجدد فقط موارد جدید را اضافه می‌کند.</small>
                  </div>
                ) : null}
              </>
            ) : null}
          </Panel>

          {canOutbox ? (
            <Panel
              title={<span className="unit-title"><MailCheck size={17} /> صندوق خروجی شبیه‌سازی‌شده</span>}
              subtitle="همهٔ پیام‌ها فقط ثبت نمایشی شده‌اند و هیچ کانال بیرونی فراخوانی نشده است."
              actions={<button className="btn btn-sm" onClick={loadOutbox}><RotateCcw size={14} /> به‌روزرسانی</button>}
              flush
            >
              <div className="tabs-bar">
                <div className="tabs mini-tabs">
                  <button className={channel === '' ? 'tab active' : 'tab'} onClick={() => setChannel('')}>همه</button>
                  {(outbox?.channels || []).filter((c: any) => c.channel !== 'payment').map((c: any) => (
                    <button key={c.channel} className={channel === c.channel ? 'tab active' : 'tab'} onClick={() => setChannel(c.channel)}>
                      {CHANNEL[c.channel] || c.channel} <span className="tab-count">{faNum(c.count)}</span>
                    </button>
                  ))}
                </div>
              </div>
              {outboxError ? <div className="panel-pad"><ErrorBox message={outboxError} onRetry={loadOutbox} /></div> : null}
              {!outbox && !outboxError ? <div className="panel-pad"><Spinner /></div> : null}
              {outbox ? (outboxItems.length === 0 ? (
                <EmptyState title="پیامی در صندوق خروجی نیست" text="با ثبت پیام برای مشتری یا اجرای خودکارسازی‌ها، پیام‌های شبیه‌سازی‌شده اینجا نمایش داده می‌شوند." icon={<MessageSquare size={22} />} />
              ) : (
                <div className="outbox-list">
                  {outboxItems.slice(0, 40).map((o: any) => (
                    <div className="outbox-item" key={o.id}>
                      <div className="outbox-item-head">
                        <Badge tone={o.channel === 'payment' ? 'warn' : 'info'}>{CHANNEL[o.channel] || o.channel}</Badge>
                        <Badge tone="ok" dot>شبیه‌سازی‌شده</Badge>
                        <span className="mono muted small" dir="ltr">{o.recipient}</span>
                        <span className="muted small outbox-time">{formatDateTime(o.created_at)}</span>
                      </div>
                      <strong>{o.template}</strong>
                      <p className="outbox-body">{o.body}</p>
                    </div>
                  ))}
                </div>
              )) : null}
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}
