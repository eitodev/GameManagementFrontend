import { NavLink } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CircleDollarSign,
  Gamepad2,
  Layers,
  Package,
  Users,
} from 'lucide-react'
import './welcome.css'

const features = [
  { title: '玩家管理', description: '依玩家資訊探索帳號狀態與營運資料。', path: '/players', icon: Users, number: '01' },
  { title: '玩家背包', description: '查看道具持有量、堆疊與異動歷史。', path: '/inventory', icon: Package, number: '02' },
  { title: '玩家貨幣', description: '檢視貨幣餘額與交易紀錄。', path: '/currencies', icon: CircleDollarSign, number: '03' },
  { title: '稽核紀錄', description: '追蹤重要操作與資料異動。', path: '/audit-logs', icon: Activity, number: '04' },
]

export default function WelcomePage() {
  return (
    <div className="portfolio-landing">
      <header className="portfolio-header">
        <NavLink to="/" className="portfolio-brand" aria-label="遊戲營運後台首頁">
          <span className="portfolio-brand-mark"><Gamepad2 size={23} /></span>
          <span><strong>遊戲營運後台</strong><small>玩家資產與權限管理</small></span>
        </NavLink>
        <nav className="portfolio-nav" aria-label="展示導覽">
          <a href="#portfolio-features">後台功能</a>
          <a href="#portfolio-guide">探索流程</a>
          <NavLink to="/login" className="portfolio-nav-cta">管理員登入 <ArrowRight size={16} /></NavLink>
        </nav>
      </header>

      <main className="portfolio-main">
        <section className="portfolio-hero">
          <div className="portfolio-hero-copy">
            <div className="portfolio-kicker"><span /> 遊戲營運後台作品展示</div>
            <h1>從玩家出發，<br /><em>掌握遊戲營運。</em></h1>
            <p>探索玩家資料、背包與貨幣管理，並透過操作紀錄了解每一次重要異動。</p>
            <div className="portfolio-actions">
              <NavLink to="/overview" className="portfolio-primary">開始探索 <ArrowRight size={18} /></NavLink>
              <a href="#portfolio-features" className="portfolio-secondary">認識後台功能</a>
            </div>
            <div className="portfolio-notice">
              <strong>共用展示環境</strong>
              <span>登入後連接展示 API；操作會寫入共用展示資料庫，資料可能定期重置。</span>
            </div>
          </div>

          <div className="portfolio-visual" aria-hidden="true">
            <div className="portfolio-visual-grid" />
            <div className="portfolio-visual-panel">
              <div className="portfolio-panel-bar"><span /><span /><span /><strong>展示環境</strong></div>
              <div className="portfolio-panel-content">
                <div className="portfolio-panel-title"><span className="portfolio-panel-icon"><Layers size={23} /></span><div><small>操作導覽</small><strong>玩家營運流程</strong></div></div>
                <div className="portfolio-panel-step"><span><Users size={17} /></span><div><strong>找到玩家</strong><small>帳號資料與狀態</small></div><i>01</i></div>
                <div className="portfolio-panel-step"><span><Package size={17} /></span><div><strong>檢視資產</strong><small>背包與貨幣餘額</small></div><i>02</i></div>
                <div className="portfolio-panel-step"><span><Activity size={17} /></span><div><strong>追蹤異動</strong><small>交易與稽核紀錄</small></div><i>03</i></div>
              </div>
            </div>
          </div>
        </section>

        <section id="portfolio-features" className="portfolio-section">
          <div className="portfolio-section-heading">
            <div><div className="portfolio-eyebrow">後台功能</div><h2>依工作情境探索</h2></div>
            <p>選擇功能，前往對應的後台頁面。</p>
          </div>
          <div className="portfolio-feature-grid">
            {features.map(({ title, description, path, icon: Icon, number }) => (
              <NavLink to={path} className="portfolio-feature-card" key={path}>
                <div className="portfolio-feature-top"><span><Icon size={22} /></span><small>{number}</small></div>
                <h3>{title}</h3>
                <p>{description}</p>
                <div className="portfolio-feature-link">前往頁面 <ArrowUpRight size={15} /></div>
              </NavLink>
            ))}
          </div>
        </section>

        <section id="portfolio-guide" className="portfolio-guide">
          <div><div className="portfolio-eyebrow">探索流程</div><h2>從玩家資料追蹤到操作紀錄</h2></div>
          <ol>
            <li><span>01</span> 搜尋玩家</li>
            <li><span>02</span> 檢視背包與貨幣</li>
            <li><span>03</span> 查看異動紀錄</li>
          </ol>
          <p>後台已串接登入、玩家、資產、目錄與稽核 API；可執行操作依登入帳號權限決定。</p>
        </section>
      </main>
      <footer className="portfolio-footer">遊戲營運後台 <span>作品集展示</span></footer>
    </div>
  )
}


