import './font.css';
import { mount } from 'svelte';
import App from './App.svelte';
import './gaya.css';

const target = document.getElementById('app');
if (!target) throw new Error('elemen #app tidak ada');
export default mount(App, { target });
