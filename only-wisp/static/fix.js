const REMOTE_URL = "https://cdn.jsdelivr.net/gh/Ale7208/geometry-dash-wasm/";
const oldFetch = window.fetch;
window.fetch=function(...args){
    if (!args[0].includes(":")) {
        args[0]=REMOTE_URL+args[0];
    }
    return oldFetch(...args);
};
const XHTML_NS = "http://www.w3.org/1999/xhtml";
const root = document.querySelector("foreignObject").firstElementChild;
const head = root.querySelector("head");
const body = root.querySelector("body");
const originalCreateElement = document.createElement.bind(document);
const originalCreateElementNS = document.createElementNS.bind(document);

Object.defineProperty(document, "head", {
get() {
    return head;
},
configurable: true,
});
Object.defineProperty(document, "body", {
get() {
    return document.querySelector("foreignObject").firstElementChild.querySelector("body");
},
configurable: true,
});
Object.defineProperty(document, "documentElement", {
get() {
    return root;
},
configurable: true,
});

document.createElement = function (tagName, options) {
if (typeof tagName === "string") {
    return originalCreateElementNS(XHTML_NS, tagName, options);
}
return originalCreateElement(tagName, options);
};

document.createElementNS = function (namespaceURI, qualifiedName, options) {
if (namespaceURI == null || namespaceURI === XHTML_NS) {
    return originalCreateElementNS(XHTML_NS, qualifiedName, options);
}
return originalCreateElementNS(namespaceURI, qualifiedName, options);
};