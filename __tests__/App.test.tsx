import React from 'react';
import App from '../App';

describe('App', () => {
  it('exports a valid React component', () => {
    expect(typeof App).toBe('function');
    // Render a no-op element that references the component to ensure imports
    // resolve without exploding (prop validation, default exports, etc).
    const element = React.createElement(App, {});
    expect(element).toBeTruthy();
    expect(element.type).toBe(App);
  });
});
