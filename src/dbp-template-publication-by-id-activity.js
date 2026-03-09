import { createInstance } from './i18n.js';
import { css, html } from 'lit';
import { ScopedElementsMixin } from '@dbp-toolkit/common';
import * as commonUtils from '@dbp-toolkit/common/utils';
import { Icon } from '@dbp-toolkit/common';
import * as commonStyles from '@dbp-toolkit/common/styles';
import DBPLitElement from '@dbp-toolkit/common/dbp-lit-element';
import metadata from './dbp-template-publication-by-id-activity.metadata.json';

class PublicationByIdActivity extends ScopedElementsMixin(DBPLitElement) {
    constructor() {
        super();
        this._i18n = createInstance();
        this.lang = this._i18n.language;
        this.activity = metadata;
        this.auth = null;
        this.entryPointUrl = null;
        this.publicationId = '';
        this.publication = null; // single publication data
    }

    static get scopedElements() {
        return {
            'dbp-icon': Icon,
        };
    }

    static get properties() {
        return {
            lang: { type: String },
            auth: { type: Object },
            entryPointUrl: { type: String, attribute: 'entry-point-url' },
            publicationId: { type: String, attribute: 'publication-id' },
            publication: { type: Object },
        };
    }

    update(changedProperties) {
        changedProperties.forEach((oldValue, propName) => {
            if (propName === 'lang') {
                this._i18n.changeLanguage(this.lang);
            }
        });
        super.update(changedProperties);
    }

    static get styles() {
        return [
            commonStyles.getThemeCSS(),
            css`
                .hidden { display: none; }
                table { border-collapse: collapse; width: 100%; }
                th, td { border: 1px solid #ddd; padding: 8px; }
                th { background-color: #f4f4f4; text-align: left; }
            `,
        ];
    }

    async fetchPublicationById() {
        if (!this.auth?.token || !this.entryPointUrl || !this.publicationId) {
            console.warn('Missing auth, entryPointUrl, or publicationId');
            return;
        }

        try {
            const response = await fetch(
                `${this.entryPointUrl}/base/publications/${this.publicationId}`,
                {
                    headers: {
                        'Content-Type': 'application/ld+json',
                        Authorization: 'Bearer ' + this.auth.token,
                    },
                }
            );
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            this.publication = await response.json();
            console.log('Publication by ID:', this.publication);
        } catch (err) {
            console.error('Error fetching publication by ID:', err);
            this.publication = null;
        }
        this.requestUpdate();
    }

    render() {
        const loggedIn = this.auth && this.auth.token;
        const i18n = this._i18n;

        return html`
            <h3>${this.activity.name?.en || 'Publication by ID'}</h3>
            <p>${this.activity.description?.en || 'Fetch a single publication by its identifier'}</p>

            <div class="${loggedIn ? '' : 'hidden'}">
                <input
                    type="text"
                    placeholder="Enter Publication ID"
                    .value="${this.publicationId}"
                    @input="${(e) => (this.publicationId = e.target.value)}"
                />
                <button @click="${this.fetchPublicationById}">Fetch</button>

                ${this.publication
            ? html`
                          <table>
                              <tr><th>Identifier</th><td>${this.publication.identifier}</td></tr>
                              <tr><th>Name</th><td>${this.publication.name}</td></tr>
                          </table>
                      `
            : ''}
            </div>

            <div class="${!loggedIn ? '' : 'hidden'}">
                <p>${i18n.t('please-log-in')}</p>
            </div>
        `;
    }
}

commonUtils.defineCustomElement(
    'dbp-template-publication-by-id-activity',
    PublicationByIdActivity
);
