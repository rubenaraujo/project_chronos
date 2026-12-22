import { $, h } from './dom.js';
import { fetchTrip } from './api.js';
import { titleCase } from './text.js';

let controller = null;
let opener = null;

function tripHeader(origin, destination, meta, tags) {
    return [
        h(
            'div',
            { class: 'trip-head' },
            h('h2', { id: 'popup-title' }, `${titleCase(origin)} → ${titleCase(destination)}`),
            h('p', {}, meta || 'A carregar percurso…'),
        ),
        h(
            'div',
            { class: 'trip-tags' },
            tags.map((tag) => h('span', { class: 'pill' }, tag)),
        ),
    ];
}

function tripView(trip) {
    const nextIndex = trip.stops.findIndex((stop) => !stop.passed);
    const tags = [
        trip.service && titleCase(trip.service),
        trip.operator,
        trip.status && titleCase(trip.status),
    ].filter(Boolean);
    const meta = [`${trip.departure} → ${trip.arrival}`, trip.duration].filter(Boolean).join(' · ');
    return [
        ...tripHeader(trip.origin, trip.destination, meta, tags),
        h(
            'ol',
            { class: 'timeline' },
            trip.stops.map((stop, index) =>
                h(
                    'li',
                    {
                        class: ['stop', stop.passed && 'done', index === nextIndex && 'next']
                            .filter(Boolean)
                            .join(' '),
                    },
                    h('span', {}, titleCase(stop.name)),
                    h('time', {}, stop.time),
                ),
            ),
        ),
    ];
}

export function openSheet(item, trigger) {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    opener = trigger ?? null;
    const trainId = typeof item === 'object' ? item.train : item;
    const content = $('popup-content');
    const preview = $('popup-head-preview');
    content.replaceChildren();
    if (typeof item === 'object' && item.from && item.to) {
        const previewTags = [
            item.service && titleCase(item.service),
            item.operator,
            item.obs && titleCase(item.obs),
        ].filter(Boolean);
        preview.replaceChildren(
            ...tripHeader(item.from, item.to, `${item.eta || item.time} · A carregar paragens…`, previewTags),
        );
    } else {
        preview.replaceChildren();
    }
    $('popup').classList.add('loading');
    document.body.classList.add('sheet-open', 'no-scroll');
    $('table').inert = true;
    $('popup').focus();

    fetchTrip(trainId, signal)
        .then((trip) => {
            preview.replaceChildren();
            content.replaceChildren(...tripView(trip));
        })
        .catch((error) => {
            if (signal.aborted) return;
            console.error('Trip fetch failed:', error);
            preview.replaceChildren();
            content.replaceChildren(h('p', { class: 'empty' }, 'Não foi possível carregar o percurso.'));
        })
        .finally(() => {
            if (!signal.aborted) $('popup').classList.remove('loading');
        });
}

export function closeSheet() {
    if (!document.body.classList.contains('sheet-open')) return;
    controller?.abort();
    document.body.classList.remove('sheet-open', 'no-scroll');
    $('table').inert = false;
    opener?.focus?.();
    opener = null;
}

export function initSheet() {
    $('backdrop').addEventListener('click', closeSheet);
    $('popup-close').addEventListener('click', closeSheet);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeSheet();
    });
}
