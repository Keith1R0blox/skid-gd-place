// src/utils/pinch.ts

import { vec } from './vector'; // Assuming vec is exported from vector.ts

export function pinch(node: HTMLElement) {
    let pointers: PointerEvent[] = [];
    let startDistance = 0;
    let startCenter = new vec(0, 0); // << FIX: ADDED 'new'

    function onPointerDown(event: PointerEvent) {
        pointers.push(event);
        if (pointers.length === 2) {
            const p1 = pointers[0];
            const p2 = pointers[1];
            startDistance = Math.sqrt(
                Math.pow(p1.clientX - p2.clientX, 2) +
                Math.pow(p1.clientY - p2.clientY, 2)
            );
            startCenter = new vec( // << FIX: ADDED 'new'
                (p1.clientX + p2.clientX) / 2,
                (p1.clientY + p2.clientY) / 2
            );
        }
        node.addEventListener('pointermove', onPointerMove);
        node.addEventListener('pointerup', onPointerUp);
        node.addEventListener('pointercancel', onPointerUp);
    }

    function onPointerMove(event: PointerEvent) {
        const index = pointers.findIndex(p => p.pointerId === event.pointerId);
        if (index !== -1) {
            pointers[index] = event;
        }

        if (pointers.length === 2) {
            const p1 = pointers[0];
            const p2 = pointers[1];
            const currentDistance = Math.sqrt(
                Math.pow(p1.clientX - p2.clientX, 2) +
                Math.pow(p1.clientY - p2.clientY, 2)
            );
            const currentCenter = new vec( // << FIX: ADDED 'new'
                (p1.clientX + p2.clientX) / 2,
                (p1.clientY + p2.clientY) / 2
            );

            const scale = currentDistance / startDistance;
            const deltaCenter = currentCenter.minus(startCenter); // Assuming vec has a minus method

            node.dispatchEvent(new CustomEvent('pinch', {
                detail: {
                    scale,
                    center: currentCenter,
                    deltaCenter
                }
            }));
        }
    }

    function onPointerUp(event: PointerEvent) {
        pointers = pointers.filter(p => p.pointerId !== event.pointerId);
        if (pointers.length < 2) {
            node.dispatchEvent(new CustomEvent('pinchup'));
        }
        if (pointers.length === 0) {
            node.removeEventListener('pointermove', onPointerMove);
            node.removeEventListener('pointerup', onPointerUp);
            node.removeEventListener('pointercancel', onPointerUp);
        }
    }

    node.addEventListener('pointerdown', onPointerDown);

    return {
        destroy() {
            node.removeEventListener('pointerdown', onPointerDown);
            node.removeEventListener('pointermove', onPointerMove);
            node.removeEventListener('pointerup', onPointerUp);
            node.removeEventListener('pointercancel', onPointerUp);
        }
    };
}
