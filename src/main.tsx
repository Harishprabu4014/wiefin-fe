import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Render without React.StrictMode because @fortune-sheet/react mutates refs inside setContext updaters (e.g. filter Confirm).
ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
