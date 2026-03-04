import { AppProvider, useApp } from './context/AppContext';
import Header from './components/Header';
import InvestorView from './components/InvestorView';
import FundManagerView from './components/FundManagerView';

// Main app shell — routes between Investor and Fund Manager tabs
function AppContent() {
  const { activeTab } = useApp();

  return (
    <div style={{
      height: '100vh',
      width: '100vw',
      backgroundColor: '#0a0a0a',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
    }}>
      {/* Fixed header with tab navigation */}
      <div style={{ padding: '0.5rem 0.5rem 0' }}>
        <Header />
      </div>

      {/* Active tab content fills remaining vertical space */}
      <div style={{ flex: 1, padding: '0.5rem', minHeight: 0 }}>
        {activeTab === 'investor' ? <InvestorView /> : <FundManagerView />}
      </div>
    </div>
  );
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
