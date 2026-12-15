import * as React from 'react';
import { render } from 'react-dom';
import { Provider } from 'react-redux';
import { createStore } from 'redux';

import App from './App';
import reducers from './reducers';

import '@atlaskit/css-reset/dist/bundle.css';

const store = createStore(reducers);

render(
  <Provider store={store}>
    <App />
  </Provider>,
  document.querySelector('#app'),
);
