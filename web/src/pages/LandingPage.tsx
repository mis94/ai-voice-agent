import { Link } from 'react-router-dom'
import { useI18n, type MessageKey } from '../i18n'

const STEPS = [
  ['landing.step1.title', 'landing.step1.body'],
  ['landing.step2.title', 'landing.step2.body'],
  ['landing.step3.title', 'landing.step3.body'],
  ['landing.step4.title', 'landing.step4.body'],
] as const satisfies readonly (readonly [MessageKey, MessageKey])[]

const TOPICS = [
  'field.team',
  'field.product',
  'field.stage_of_development',
  'field.traction',
  'field.market_and_competition',
  'field.funding_needs',
  'field.funding_round',
] as const satisfies readonly MessageKey[]

export function LandingPage() {
  const { t } = useI18n()
  return (
    <div>
      <section className="hero">
        <h1>{t('landing.headline')}</h1>
        <p className="lead">{t('landing.lead')}</p>
        <div className="hero-actions">
          <Link to="/start" className="btn btn-primary btn-lg">
            {t('landing.cta')}
          </Link>
          <Link to="/history">{t('landing.viewHistory')}</Link>
        </div>
      </section>

      <section className="card section" aria-labelledby="how-title">
        <h2 id="how-title">{t('landing.how.title')}</h2>
        <ol className="steps">
          {STEPS.map(([title, body]) => (
            <li key={title}>
              <h3>{t(title)}</h3>
              <p>{t(body)}</p>
            </li>
          ))}
        </ol>
        <p className="muted">{t('landing.mic')}</p>
      </section>

      <section className="card section" aria-labelledby="topics-title">
        <h2 id="topics-title">{t('landing.topics.title')}</h2>
        <ul className="topics">
          {TOPICS.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
