import React, { useState } from 'react';
import Icon from '../components/Icon.jsx';
import ActionButton from '../components/ActionButton.jsx';
import { getAccessToken, setAccessToken } from '../utils/api.js';

export default function OperatorAccess({ onSave }) {
  const [draft, setDraft] = useState('');
  const [configured, setConfigured] = useState(() => Boolean(getAccessToken()));
  const [notice, setNotice] = useState('');
  const [showToken, setShowToken] = useState(false);

  function save(event) {
    event.preventDefault();
    setAccessToken(draft);
    setConfigured(Boolean(getAccessToken()));
    setNotice(draft.trim() ? 'Operator token saved for this tab.' : 'Operator token cleared.');
    setDraft('');
    setShowToken(false);
    onSave?.();
  }

  return (
    <div className="settings-access">
      <p className="settings-panel-copy">Enter a token only if your server administrator has enabled access control. Tokens are kept for this tab only.</p>
      <form onSubmit={save}>
        <label htmlFor="operator-token">Operator token</label>
        <div className="access-form">
          <div className="instrument-field access-field">
            <Icon name="key" size={17} />
            <input id="operator-token" type={showToken ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={draft}
              onChange={event => setDraft(event.target.value)} placeholder={configured ? 'Token is set' : 'Enter operator token'} />
            <ActionButton type="button" className="button button-icon" aria-label={showToken ? 'Hide operator token' : 'Show operator token'}
              onClick={() => setShowToken(value => !value)}><Icon name={showToken ? 'eyeOff' : 'eye'} size={16} /></ActionButton>
          </div>
          <ActionButton className="button" type="submit" disabled={!draft.trim() && !configured}>
            <Icon name={draft.trim() ? 'check' : 'trash'} size={16} /> {draft.trim() ? 'Save token' : 'Clear token'}
          </ActionButton>
        </div>
        <span className="access-notice" role="status">{notice}</span>
      </form>
    </div>
  );
}
