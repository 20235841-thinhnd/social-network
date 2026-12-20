import React from 'react';
import { createRoot } from 'react-dom/client';
import CircloApp from './CircloApp';
import './styles/app.css';
import './user/index.css';
import './styles/dark-mode.css';
createRoot(document.getElementById('root')).render(<CircloApp />);
