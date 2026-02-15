// src/utils/lazyLoad.ts
export function lazyLoad(node: HTMLImageElement, src: string) {
    let observer: IntersectionObserver;

    const options = {
        root: null, // Use the viewport as the root
        rootMargin: '0px',
        threshold: 0.1, // Trigger when 10% of the image is visible
    };

    const onLoad = () => {
        node.src = src; // Set the actual image source
    };

    const onIntersect: IntersectionObserverCallback = (entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                onLoad();
                obs.unobserve(node); // Stop observing once loaded
            }
        });
    };

    if (typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(onIntersect, options);
        observer.observe(node);
    } else {
        // Fallback for browsers that don't support IntersectionObserver
        onLoad();
    }

    return {
        update(newSrc: string) {
            // If the src changes, re-observe (or just load if already visible)
            if (newSrc !== node.src && observer) {
                observer.unobserve(node);
                node.src = ''; // Clear current src
                src = newSrc; // Update src
                observer.observe(node);
            } else if (newSrc !== node.src) { // Fallback case
                 src = newSrc;
                 onLoad();
            }
        },
        destroy() {
            if (observer) {
                observer.unobserve(node);
            }
        },
    };
}
