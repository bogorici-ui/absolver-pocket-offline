import React from 'react';
import {createRoot} from 'react-dom/client';
import DeckApp from './app/deck-app';
import './app/globals.css';
createRoot(document.getElementById('root')!).render(<DeckApp ruleset={new URLSearchParams(location.search).get('edition')==='plus'?'plus':'standard'}/>);
