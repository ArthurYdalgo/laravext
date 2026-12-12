import React from "react";
import { setupProgress } from './progress.jsx';
import { clientRender, findNexus, findStrands, shouldLinkClickEventBeIntercepted } from './tools.jsx';
import { renderToString } from 'react-dom/server';
import laravext from './laravext';
import LaravextContext from './LaravextContext';
import { endProgress, startProgress } from "./progress.jsx";
import axios from "axios";

if (typeof window !== 'undefined') {
    window.addEventListener("popstate", function (event) {    
        if (window.__laravext.app.ignorePopStateEvent(event)) {
            return;
        }

        if(window.__laravext.app.disablePushedStateData()){
            window.location.reload();
            return;
        }

        try {
            clientRender(event.state.laravext_page_data, event.state.scroll_state ?? 0);

        } catch (error) {
            console.error('Error updating page data:', error);
        }
    });
}

export const laravextPageData = () => {
    return laravext().page_data;
}

export const version = () => {
    return laravextPageData().version;
}

export const nexus = () => {
    return laravextPageData().nexus;
}

export const nexusProps = () => {
    return nexus().props;
}

export const sharedProps = () => {
    return laravextPageData().shared_props;
}

export const routeParams = () => {
    return laravextPageData().route_params;
}

export const routeName = () => {
    return laravextPageData().route_name;
}

export const path = () => {
    return laravextPageData().path;
}

export const url = () => {
    return laravextPageData().url;
}

export const urlIntended = () => {
    return laravextPageData().url_intended;
}

export const queryParams = () => {
    return laravextPageData().query_params;
}

let visitAbortController = null;

export function visit(
    url,
    options = {}
) {
    const preserveScroll = options?.preserveScroll ?? false;
    const redirectToUrlIntended = options?.redirectToUrlIntended ?? window.__laravext?.app?.defaultRedirectToUrlIntended ?? true;

    if (!history?.pushState) {
        window.location.href = url;
        return;
    }

    startProgress();

    const laravext = window.__laravext;

    if (redirectToUrlIntended) {
        url = laravext.page_data.url_intended ?? url;
    }

    visitAbortController?.abort();
    const abortController = new AbortController();
    visitAbortController = abortController;

    axios
        .get(url, {
            signal: abortController.signal,
            headers: {
                "Cache-Control": "no-cache, no-store, must-revalidate",
                Pragma: "no-cache",
                Accept: "text/html, application/xhtml+xml",
                "X-Requested-With": "XMLHttpRequest",
                Expires: "0",
                "X-Laravext": true,
                "X-Laravext-Version": laravext.page_data.version,
                "X-Laravext-Root-View": laravext.page_data.root_view,
            },
        })
        .then(async ({ data, headers }) => {
            if (!headers["x-laravext"]) {
                window.location.href = url;
                return;
            }

            let location = data.path ?? url;

            if (data.action == "redirect") {
                window.location.href = data.url;
                return;
            }

            let currentScroll = { x: window.scrollX, y: window.scrollY };

            try {
                if (!laravext.app.disablePushedStateData()) {
                    let currentState = {
                        ...history.state,
                        laravext_page_data: laravext.page_data,
                        scroll_state: preserveScroll
                            ? currentScroll
                            : { x: 0, y: 0 },
                    };

                    history.replaceState(
                        currentState,
                        "",
                        window.location.href
                    );
                }

                clientRender(data.laravext_page_data, { x: 0, y: 0 });

                let newState = {
                    laravext_page_data: data.laravext_page_data,
                };

                history.pushState(
                    laravext.app.disablePushedStateData() ? {} : newState,
                    "",
                    location
                );
            } catch (error) {
                console.error("Error updating page data:", error);
                window.location.href = location;
            }

            endProgress();
        })
        .catch((error) => {
            // A newer visit superseded this one; it owns the progress bar now.
            if (axios.isCancel(error)) {
                return;
            }

            endProgress();

            // Error responses (4xx/5xx) and network failures fall back to a full page load,
            // so the browser shows whatever the server returns for that URL.
            window.location.href = url;
        })
        .finally(() => {
            if (visitAbortController === abortController) {
                visitAbortController = null;
            }
        });
}


export function Head({ title }) {
    if (title && typeof window !== 'undefined') {
        document.title = title;
    }
    return null;
}

export const Link = React.forwardRef(function Link(
  { href, preserveScroll = false, redirectToUrlIntended, children, onClick, ...props },
  ref
) {
  const handleClick = (event) => {
    if (shouldLinkClickEventBeIntercepted(event)) {
      event.preventDefault();
      visit(href, { preserveScroll, redirectToUrlIntended });
    }

    if (onClick) {
      onClick(event);
    }
  };

  return (
    <a ref={ref} href={href} onClick={handleClick} {...props}>
      {children}
    </a>
  );
});

export function createLaravextApp({ 
    nexusResolver, 
    strandsResolver, 
    conventions = ['error', 'layout', 'middleware'], 
    progress = {}, 
    beforeSetup = null, 
    setup = null, 
    setupNexus = null, 
    setupStrand = null, 
    reverseSetupOrder = false, 
    disablePushedStateData = () => false, 
    ignorePopStateEvent = (event) => event.state === null,
    defaultRedirectToUrlIntended = true
}) {

    window.__laravext.app = {
        nexusResolver,
        strandsResolver,
        conventions,
        beforeSetup,
        setup,
        setupNexus,
        setupStrand,
        reverseSetupOrder,
        disablePushedStateData,
        ignorePopStateEvent,
        defaultRedirectToUrlIntended
    }

    if (progress) {
        setupProgress(progress);
    }

    if(history?.pushState){
        history.pushState({ laravext_page_data: (disablePushedStateData() ? window.__laravext.page_data : {}) }, '', window.location.href);
    }

    clientRender();
}

export async function createLaravextSsrApp({ 
    nexusResolver, 
    strandsResolver, 
    conventions = ['error', 'layout', 'middleware'], 
    laravext, 
    document, 
    render = null, 
    beforeSetup = null, 
    setup = null, 
    setupNexus = null, 
    setupStrand = null, 
    reverseSetupOrder = false,
    defaultRedirectToUrlIntended = true
}) {
    laravext.app = {
        defaultRedirectToUrlIntended
    }

    if (beforeSetup) {
        beforeSetup({ laravext });
    }

    if (nexusResolver) {
        const nexusComponentPath = laravext?.page_data?.nexus?.page?.replaceAll('\\', '/');
        const nexusTags = findNexus(document);

        for (let i = 0; i < nexusTags.length; i++) {
            let nexusElement = nexusTags[i];

            if (nexusComponentPath) {
                let NexusModule = await nexusResolver(nexusComponentPath)
                
                let nexus = <NexusModule.default laravext={laravext} />

                conventions = conventions.filter(convention => convention !== 'page');

                for (let i = 0; i < conventions.length; i++) {
                    if (laravext?.page_data?.nexus?.[conventions[i]]) {
                        try {

                            let Convention = await nexusResolver(laravext?.page_data?.nexus?.[conventions[i]]);

                            nexus = <Convention.default laravext={laravext}>{nexus}</Convention.default>;
                        } catch (error) {
                            console.error(`Error loading convention ${conventions[i]} at ${laravext?.page_data?.nexus?.[conventions[i]]}:`, error);
                        }
                    }
                }

                if(reverseSetupOrder && setupNexus){
                    nexus = setupNexus({ nexus, laravext });
                }

                if (setup) {
                    nexus = setup({ component: nexus, laravext });
                }

                if(!reverseSetupOrder && setupNexus){
                    nexus = setupNexus({ nexus, laravext });
                }

                nexus = <LaravextContext.Provider value={laravext}>{nexus}</LaravextContext.Provider>;
                let renderedComponent = render ? render(nexus) : renderToString(nexus);
                nexusElement.innerHTML = renderedComponent;
            }
        }
    }

    if (strandsResolver) {
        const strands = findStrands(document);
        for (let i = 0; i < strands.length; i++) {
            let strandElement = strands[i];
            const strandComponentPath = strandElement.getAttribute('strand-component');
            const strandData = JSON.parse(strandElement.getAttribute('strand-data'));

            if (strandComponentPath) {
                let StrandModule = await strandsResolver(strandComponentPath)

                let strand = <StrandModule.default laravext={{ ...laravext }} {...strandData} />

                if(reverseSetupOrder && setupStrand){
                    strand = setupStrand({ strand, laravext, strandData });
                }

                if (setup) {
                    strand = setup({ component: strand, laravext });
                }

                if(!reverseSetupOrder && setupStrand){
                    strand = setupStrand({ strand, laravext, strandData });
                }

                strand = <LaravextContext.Provider value={laravext}>{strand}</LaravextContext.Provider>

                let renderedComponent = render ? render(strand) : renderToString(strand);
                strandElement.innerHTML = renderedComponent;
            }
        }
    }
}

export { default as laravext } from './laravext';