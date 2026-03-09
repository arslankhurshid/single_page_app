import { createInstance } from './i18n.js';
import { css, html } from 'lit';
import { ScopedElementsMixin } from '@dbp-toolkit/common';
import * as commonUtils from '@dbp-toolkit/common/utils';
import { Icon } from '@dbp-toolkit/common';
import * as commonStyles from '@dbp-toolkit/common/styles';
import DBPLitElement from '@dbp-toolkit/common/dbp-lit-element';
import metadata from './dbp-template-publication-activity.metadata.json';

class PublicationActivity extends ScopedElementsMixin(DBPLitElement) {
    constructor() {
        super();
        this._i18n = createInstance();
        this.lang = this._i18n.language;
        this.activity = metadata;
        this.auth = null;
        this.entryPointUrl = null;

        this.publications = [];
        this.currentPage = 1;
        this.perPage = 10;
        this.totalPages = 1;
        this.links = {}; // stores hydra:view links
    }

    static get scopedElements() {
        return { 'dbp-icon': Icon };
    }

    static get properties() {
        return {
            lang: { type: String },
            auth: { type: Object },
            entryPointUrl: { type: String, attribute: 'entry-point-url' },
            publications: { type: Array },
            currentPage: { type: Number },
            perPage: { type: Number },
            totalPages: { type: Number },
            links: { type: Object },
        };
    }

    static get styles() {
        return [
            commonStyles.getThemeCSS(),
            css`
                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 1em;
                    background: white;
                }
                th, td {
                    border: 1px solid #ddd;
                    padding: 0.6em;
                    text-align: left;
                }
                th {
                    background-color: #f4f4f4;
                }
                .pagination {
                    margin-top: 1em;
                    display: flex;
                    justify-content: center;
                    gap: 0.3em;
                    flex-wrap: wrap;
                }
                button {
                    padding: 0.4em 0.8em;
                    border: 1px solid #ccc;
                    border-radius: 5px;
                    background: #f7f7f7;
                    cursor: pointer;
                    min-width: 2em;
                }
                button:hover {
                    background: #eaeaea;
                }
                button.active {
                    background: #0078d4;
                    color: white;
                    font-weight: bold;
                }
                button:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                }
                .hidden {
                    display: none;
                }
            `,
        ];
    }

    /**
     * Fetch data from API
     * @param {string} [url] - Optional full Hydra link
     */
    async fetchPublications(url = null) {
        if (!this.auth || !this.auth.token || !this.entryPointUrl) {
            console.warn('Missing auth or entryPointUrl');
            return;
        }

        // If a pagination URL (like hydra:next) is provided, use it as-is.
        // Otherwise build the initial call.
        let endpoint = url || `${this.entryPointUrl}/base/publications?perPage=${this.perPage}&page=${this.currentPage}`;

        // Ensure full URL (if hydra links are relative)
        if (!endpoint.startsWith('http')) {
            endpoint = this.entryPointUrl.replace(/\/$/, '') + endpoint;
        }

        console.log('Fetching publications from:', endpoint);

        try {
            const response = await fetch(endpoint, {
                headers: {
                    'Content-Type': 'application/ld+json',
                    Authorization: 'Bearer ' + this.auth.token,
                },
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const data = await response.json();
            console.log('Fetched data:', data);

            // Set publications
            this.publications = data['hydra:member'] || [];

            // Parse pagination info from hydra:view
            const view = data['hydra:view'] || {};
            this.links = {
                first: view['hydra:first'] || null,
                prev: view['hydra:previous'] || null,
                next: view['hydra:next'] || null,
                last: view['hydra:last'] || null,
            };

            // Parse current page number from URL
            const currentMatch = endpoint.match(/page=(\d+)/);
            this.currentPage = currentMatch ? parseInt(currentMatch[1]) : 1;

            // Determine total pages
            if (view['hydra:last']) {
                const lastMatch = view['hydra:last'].match(/page=(\d+)/);
                this.totalPages = lastMatch ? parseInt(lastMatch[1]) : this.currentPage;
            } else if (view['hydra:next']) {
                this.totalPages = this.currentPage + 1;
            } else {
                this.totalPages = this.currentPage;
            }

            // Always show pagination
            if (this.totalPages < 1) this.totalPages = 1;

            this.requestUpdate();
        } catch (err) {
            console.error('Error fetching publications:', err);
        }
    }


    onClick() {
        this.currentPage = 1;
        this.fetchPublications();
    }

    renderTable() {
        if (!this.publications.length) {
            return html`<p>No publications found.</p>`;
        }

        return html`
            <table>
                <thead>
                <tr>
                    <th>Identifier</th>
                    <th>Title</th>
                    <th>Authors</th>
                </tr>
                </thead>
                <tbody>
                ${this.publications.map(
                    (pub) => html`
                        <tr>
                            <td>${pub.identifier}</td>
                            <td>${pub.name}</td>
                            <td>${pub.authors || '-'}</td>
                        </tr>
                    `
                )}
                </tbody>
            </table>
            ${this.renderPagination()}
        `;
    }

    renderPagination() {
        const pages = Array.from({ length: this.totalPages }, (_, i) => i + 1);

        return html`
            <div class="pagination">
                <button ?disabled="${!this.links.first}" @click="${() => this.fetchPublications(this.links.first)}">« First</button>
                <button ?disabled="${!this.links.prev}" @click="${() => this.fetchPublications(this.links.prev)}">‹ Prev</button>

                ${pages.map(
                    (p) => html`
                        <button
                            class="${p === this.currentPage ? 'active' : ''}"
                            @click="${() => this.fetchPublications(`${this.entryPointUrl}/base/publications?perPage=${this.perPage}&page=${p}`)}"
                        >
                            ${p}
                        </button>
                    `
                )}

                <button ?disabled="${!this.links.next}" @click="${() => this.fetchPublications(this.links.next)}">Next ›</button>
                <button ?disabled="${!this.links.last}" @click="${() => this.fetchPublications(this.links.last)}">Last »</button>
            </div>
        `;
    }
    render() {
        const loggedIn = this.auth && this.auth.token;
        const i18n = this._i18n;

        return html`
            <h3>${this.activity.name?.en || 'Publications'}</h3>
            <p>${this.activity.description?.en || 'Browse publications from API'}</p>

            <div class="${loggedIn ? '' : 'hidden'}">
                <input type="button" value="Load Publications" @click="${this.onClick}"></input>
                ${this.renderTable()}
            </div>

            <div class="${!loggedIn ? '' : 'hidden'}">
                <p>${i18n.t('please-log-in')}</p>
            </div>
        `;
    }
}

commonUtils.defineCustomElement('dbp-template-publication-activity', PublicationActivity);
