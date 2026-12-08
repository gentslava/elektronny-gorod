/* eg-intercom-call-card — собранный бандл. Источник: frontend/src/. Не редактировать вручную. */
var ht=Object.defineProperty;var ut=Object.getOwnPropertyDescriptor;var d=(s,t,e,i)=>{for(var r=i>1?void 0:i?ut(t,e):t,n=s.length-1,a;n>=0;n--)(a=s[n])&&(r=(i?a(t,e,r):a(r))||r);return i&&r&&ht(t,e,r),r};var J=globalThis,Z=J.ShadowRoot&&(J.ShadyCSS===void 0||J.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,de=Symbol(),Se=new WeakMap,j=class{constructor(t,e,i){if(this._$cssResult$=!0,i!==de)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(Z&&t===void 0){let i=e!==void 0&&e.length===1;i&&(t=Se.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&Se.set(e,t))}return t}toString(){return this.cssText}},Ae=s=>new j(typeof s=="string"?s:s+"",void 0,de),x=(s,...t)=>{let e=s.length===1?s[0]:t.reduce((i,r,n)=>i+(a=>{if(a._$cssResult$===!0)return a.cssText;if(typeof a=="number")return a;throw Error("Value passed to 'css' function must be a 'css' function result: "+a+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(r)+s[n+1],s[0]);return new j(e,s,de)},Ee=(s,t)=>{if(Z)s.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let i=document.createElement("style"),r=J.litNonce;r!==void 0&&i.setAttribute("nonce",r),i.textContent=e.cssText,s.appendChild(i)}},pe=Z?s=>s:s=>s instanceof CSSStyleSheet?(t=>{let e="";for(let i of t.cssRules)e+=i.cssText;return Ae(e)})(s):s;var{is:gt,defineProperty:mt,getOwnPropertyDescriptor:ft,getOwnPropertyNames:vt,getOwnPropertySymbols:_t,getPrototypeOf:bt}=Object,Q=globalThis,Re=Q.trustedTypes,yt=Re?Re.emptyScript:"",xt=Q.reactiveElementPolyfillSupport,q=(s,t)=>s,I={toAttribute(s,t){switch(t){case Boolean:s=s?yt:null;break;case Object:case Array:s=s==null?s:JSON.stringify(s)}return s},fromAttribute(s,t){let e=s;switch(t){case Boolean:e=s!==null;break;case Number:e=s===null?null:Number(s);break;case Object:case Array:try{e=JSON.parse(s)}catch{e=null}}return e}},ee=(s,t)=>!gt(s,t),Te={attribute:!0,type:String,converter:I,reflect:!1,useDefault:!1,hasChanged:ee};Symbol.metadata??=Symbol("metadata"),Q.litPropertyMetadata??=new WeakMap;var R=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=Te){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let i=Symbol(),r=this.getPropertyDescriptor(t,i,e);r!==void 0&&mt(this.prototype,t,r)}}static getPropertyDescriptor(t,e,i){let{get:r,set:n}=ft(this.prototype,t)??{get(){return this[e]},set(a){this[e]=a}};return{get:r,set(a){let c=r?.call(this);n?.call(this,a),this.requestUpdate(t,c,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??Te}static _$Ei(){if(this.hasOwnProperty(q("elementProperties")))return;let t=bt(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(q("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(q("properties"))){let e=this.properties,i=[...vt(e),..._t(e)];for(let r of i)this.createProperty(r,e[r])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[i,r]of e)this.elementProperties.set(i,r)}this._$Eh=new Map;for(let[e,i]of this.elementProperties){let r=this._$Eu(e,i);r!==void 0&&this._$Eh.set(r,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let i=new Set(t.flat(1/0).reverse());for(let r of i)e.unshift(pe(r))}else t!==void 0&&e.push(pe(t));return e}static _$Eu(t,e){let i=e.attribute;return i===!1?void 0:typeof i=="string"?i:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let i of e.keys())this.hasOwnProperty(i)&&(t.set(i,this[i]),delete this[i]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Ee(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$ET(t,e){let i=this.constructor.elementProperties.get(t),r=this.constructor._$Eu(t,i);if(r!==void 0&&i.reflect===!0){let n=(i.converter?.toAttribute!==void 0?i.converter:I).toAttribute(e,i.type);this._$Em=t,n==null?this.removeAttribute(r):this.setAttribute(r,n),this._$Em=null}}_$AK(t,e){let i=this.constructor,r=i._$Eh.get(t);if(r!==void 0&&this._$Em!==r){let n=i.getPropertyOptions(r),a=typeof n.converter=="function"?{fromAttribute:n.converter}:n.converter?.fromAttribute!==void 0?n.converter:I;this._$Em=r;let c=a.fromAttribute(e,n.type);this[r]=c??this._$Ej?.get(r)??c,this._$Em=null}}requestUpdate(t,e,i,r=!1,n){if(t!==void 0){let a=this.constructor;if(r===!1&&(n=this[t]),i??=a.getPropertyOptions(t),!((i.hasChanged??ee)(n,e)||i.useDefault&&i.reflect&&n===this._$Ej?.get(t)&&!this.hasAttribute(a._$Eu(t,i))))return;this.C(t,e,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:i,reflect:r,wrapped:n},a){i&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,a??e??this[t]),n!==!0||a!==void 0)||(this._$AL.has(t)||(this.hasUpdated||i||(e=void 0),this._$AL.set(t,e)),r===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[r,n]of this._$Ep)this[r]=n;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[r,n]of i){let{wrapped:a}=n,c=this[r];a!==!0||this._$AL.has(r)||c===void 0||this.C(r,void 0,n,c)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(e)):this._$EM()}catch(i){throw t=!1,this._$EM(),i}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};R.elementStyles=[],R.shadowRootOptions={mode:"open"},R[q("elementProperties")]=new Map,R[q("finalized")]=new Map,xt?.({ReactiveElement:R}),(Q.reactiveElementVersions??=[]).push("2.1.2");var _e=globalThis,Pe=s=>s,te=_e.trustedTypes,Ce=te?te.createPolicy("lit-html",{createHTML:s=>s}):void 0,De="$lit$",C=`lit$${Math.random().toFixed(9).slice(2)}$`,Ne="?"+C,wt=`<${Ne}>`,O=document,W=()=>O.createComment(""),F=s=>s===null||typeof s!="object"&&typeof s!="function",be=Array.isArray,$t=s=>be(s)||typeof s?.[Symbol.iterator]=="function",he=`[ 	
\f\r]`,V=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Me=/-->/g,He=/>/g,H=RegExp(`>|${he}(?:([^\\s"'>=/]+)(${he}*=${he}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Le=/'/g,Oe=/"/g,ze=/^(?:script|style|textarea|title)$/i,ye=s=>(t,...e)=>({_$litType$:s,strings:t,values:e}),l=ye(1),Qt=ye(2),ei=ye(3),T=Symbol.for("lit-noChange"),p=Symbol.for("lit-nothing"),Ue=new WeakMap,L=O.createTreeWalker(O,129);function Be(s,t){if(!be(s)||!s.hasOwnProperty("raw"))throw Error("invalid template strings array");return Ce!==void 0?Ce.createHTML(t):t}var kt=(s,t)=>{let e=s.length-1,i=[],r,n=t===2?"<svg>":t===3?"<math>":"",a=V;for(let c=0;c<e;c++){let o=s[c],g,v,u=-1,_=0;for(;_<o.length&&(a.lastIndex=_,v=a.exec(o),v!==null);)_=a.lastIndex,a===V?v[1]==="!--"?a=Me:v[1]!==void 0?a=He:v[2]!==void 0?(ze.test(v[2])&&(r=RegExp("</"+v[2],"g")),a=H):v[3]!==void 0&&(a=H):a===H?v[0]===">"?(a=r??V,u=-1):v[1]===void 0?u=-2:(u=a.lastIndex-v[2].length,g=v[1],a=v[3]===void 0?H:v[3]==='"'?Oe:Le):a===Oe||a===Le?a=H:a===Me||a===He?a=V:(a=H,r=void 0);let w=a===H&&s[c+1].startsWith("/>")?" ":"";n+=a===V?o+wt:u>=0?(i.push(g),o.slice(0,u)+De+o.slice(u)+C+w):o+C+(u===-2?c:w)}return[Be(s,n+(s[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),i]},K=class s{constructor({strings:t,_$litType$:e},i){let r;this.parts=[];let n=0,a=0,c=t.length-1,o=this.parts,[g,v]=kt(t,e);if(this.el=s.createElement(g,i),L.currentNode=this.el.content,e===2||e===3){let u=this.el.content.firstChild;u.replaceWith(...u.childNodes)}for(;(r=L.nextNode())!==null&&o.length<c;){if(r.nodeType===1){if(r.hasAttributes())for(let u of r.getAttributeNames())if(u.endsWith(De)){let _=v[a++],w=r.getAttribute(u).split(C),P=/([.?@])?(.*)/.exec(_);o.push({type:1,index:n,name:P[2],strings:w,ctor:P[1]==="."?ge:P[1]==="?"?me:P[1]==="@"?fe:N}),r.removeAttribute(u)}else u.startsWith(C)&&(o.push({type:6,index:n}),r.removeAttribute(u));if(ze.test(r.tagName)){let u=r.textContent.split(C),_=u.length-1;if(_>0){r.textContent=te?te.emptyScript:"";for(let w=0;w<_;w++)r.append(u[w],W()),L.nextNode(),o.push({type:2,index:++n});r.append(u[_],W())}}}else if(r.nodeType===8)if(r.data===Ne)o.push({type:2,index:n});else{let u=-1;for(;(u=r.data.indexOf(C,u+1))!==-1;)o.push({type:7,index:n}),u+=C.length-1}n++}}static createElement(t,e){let i=O.createElement("template");return i.innerHTML=t,i}};function D(s,t,e=s,i){if(t===T)return t;let r=i!==void 0?e._$Co?.[i]:e._$Cl,n=F(t)?void 0:t._$litDirective$;return r?.constructor!==n&&(r?._$AO?.(!1),n===void 0?r=void 0:(r=new n(s),r._$AT(s,e,i)),i!==void 0?(e._$Co??=[])[i]=r:e._$Cl=r),r!==void 0&&(t=D(s,r._$AS(s,t.values),r,i)),t}var ue=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:i}=this._$AD,r=(t?.creationScope??O).importNode(e,!0);L.currentNode=r;let n=L.nextNode(),a=0,c=0,o=i[0];for(;o!==void 0;){if(a===o.index){let g;o.type===2?g=new G(n,n.nextSibling,this,t):o.type===1?g=new o.ctor(n,o.name,o.strings,this,t):o.type===6&&(g=new ve(n,this,t)),this._$AV.push(g),o=i[++c]}a!==o?.index&&(n=L.nextNode(),a++)}return L.currentNode=O,r}p(t){let e=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}},G=class s{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,i,r){this.type=2,this._$AH=p,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=D(this,t,e),F(t)?t===p||t==null||t===""?(this._$AH!==p&&this._$AR(),this._$AH=p):t!==this._$AH&&t!==T&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):$t(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==p&&F(this._$AH)?this._$AA.nextSibling.data=t:this.T(O.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:i}=t,r=typeof i=="number"?this._$AC(t):(i.el===void 0&&(i.el=K.createElement(Be(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===r)this._$AH.p(e);else{let n=new ue(r,this),a=n.u(this.options);n.p(e),this.T(a),this._$AH=n}}_$AC(t){let e=Ue.get(t.strings);return e===void 0&&Ue.set(t.strings,e=new K(t)),e}k(t){be(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,i,r=0;for(let n of t)r===e.length?e.push(i=new s(this.O(W()),this.O(W()),this,this.options)):i=e[r],i._$AI(n),r++;r<e.length&&(this._$AR(i&&i._$AB.nextSibling,r),e.length=r)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let i=Pe(t).nextSibling;Pe(t).remove(),t=i}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},N=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,i,r,n){this.type=1,this._$AH=p,this._$AN=void 0,this.element=t,this.name=e,this._$AM=r,this.options=n,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=p}_$AI(t,e=this,i,r){let n=this.strings,a=!1;if(n===void 0)t=D(this,t,e,0),a=!F(t)||t!==this._$AH&&t!==T,a&&(this._$AH=t);else{let c=t,o,g;for(t=n[0],o=0;o<n.length-1;o++)g=D(this,c[i+o],e,o),g===T&&(g=this._$AH[o]),a||=!F(g)||g!==this._$AH[o],g===p?t=p:t!==p&&(t+=(g??"")+n[o+1]),this._$AH[o]=g}a&&!r&&this.j(t)}j(t){t===p?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},ge=class extends N{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===p?void 0:t}},me=class extends N{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==p)}},fe=class extends N{constructor(t,e,i,r,n){super(t,e,i,r,n),this.type=5}_$AI(t,e=this){if((t=D(this,t,e,0)??p)===T)return;let i=this._$AH,r=t===p&&i!==p||t.capture!==i.capture||t.once!==i.once||t.passive!==i.passive,n=t!==p&&(i===p||r);r&&this.element.removeEventListener(this.name,this,i),n&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},ve=class{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){D(this,t)}};var St=_e.litHtmlPolyfillSupport;St?.(K,G),(_e.litHtmlVersions??=[]).push("3.3.3");var je=(s,t,e)=>{let i=e?.renderBefore??t,r=i._$litPart$;if(r===void 0){let n=e?.renderBefore??null;i._$litPart$=r=new G(t.insertBefore(W(),n),n,void 0,e??{})}return r._$AI(s),r};var xe=globalThis,b=class extends R{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=je(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return T}};b._$litElement$=!0,b.finalized=!0,xe.litElementHydrateSupport?.({LitElement:b});var At=xe.litElementPolyfillSupport;At?.({LitElement:b});(xe.litElementVersions??=[]).push("4.2.2");var k=s=>(t,e)=>{e!==void 0?e.addInitializer(()=>{customElements.define(s,t)}):customElements.define(s,t)};var Et={attribute:!0,type:String,converter:I,reflect:!1,hasChanged:ee},Rt=(s=Et,t,e)=>{let{kind:i,metadata:r}=e,n=globalThis.litPropertyMetadata.get(r);if(n===void 0&&globalThis.litPropertyMetadata.set(r,n=new Map),i==="setter"&&((s=Object.create(s)).wrapped=!0),n.set(e.name,s),i==="accessor"){let{name:a}=e;return{set(c){let o=t.get.call(this);t.set.call(this,c),this.requestUpdate(a,o,s,!0,c)},init(c){return c!==void 0&&this.C(a,void 0,s,c),c}}}if(i==="setter"){let{name:a}=e;return function(c){let o=this[a];t.call(this,c),this.requestUpdate(a,o,s,!0,c)}}throw Error("Unsupported decorator location: "+i)};function h(s){return(t,e)=>typeof e=="object"?Rt(s,t,e):((i,r,n)=>{let a=r.hasOwnProperty(n);return r.constructor.createProperty(n,i),a?Object.getOwnPropertyDescriptor(r,n):void 0})(s,t,e)}function m(s){return h({...s,state:!0,attribute:!1})}var qe={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},se=s=>(...t)=>({_$litDirective$:s,values:t}),re=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,e,i){this._$Ct=t,this._$AM=e,this._$Ci=i}_$AS(t,e){return this.update(t,e)}update(t,e){return this.render(...e)}};var U=class extends re{constructor(t){if(super(t),this.it=p,t.type!==qe.CHILD)throw Error(this.constructor.directiveName+"() can only be used in child bindings")}render(t){if(t===p||t==null)return this._t=void 0,this.it=t;if(t===T)return t;if(typeof t!="string")throw Error(this.constructor.directiveName+"() called with a non-string value");if(t===this.it)return this._t;this.it=t;let e=[t];return e.raw=e,this._t={_$litType$:this.constructor.resultType,strings:e,values:[]}}};U.directiveName="unsafeHTML",U.resultType=1;var Ii=se(U);var Y=class extends U{};Y.directiveName="unsafeSVG",Y.resultType=2;var Ie=se(Y);var Tt={"key-round":'<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',lock:'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',"lock-open":'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',phone:'<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',"phone-off":'<path d="M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272"/><path d="M22 2 2 22"/><path d="M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473"/>',mic:'<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',"mic-off":'<path d="M12 19v3"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M16.95 16.95A7 7 0 0 1 5 12v-2"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="m2 2 20 20"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>',"volume-2":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',"volume-x":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',timer:'<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',"refresh-cw":'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',"door-open":'<path d="M11 20H2"/><path d="M11 4.562v16.157a1 1 0 0 0 1.242.97L19 20V5.562a2 2 0 0 0-1.515-1.94l-4-1A2 2 0 0 0 11 4.561z"/><path d="M11 4H8a2 2 0 0 0-2 2v14"/><path d="M14 12h.01"/><path d="M22 20h-3"/>',"video-off":'<path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/>',"wifi-off":'<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',"circle-check":'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',"chevron-right":'<path d="m9 18 6-6-6-6"/>',"bell-ring":'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M22 8c0-2.3-.8-4.3-2-6"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/>',"loader-circle":'<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',"door-closed":'<path d="M10 12h.01"/><path d="M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14"/><path d="M2 20h20"/>'},z=class extends b{constructor(){super(...arguments);this.name=""}render(){let e=Tt[this.name]??"";return l`<svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >${Ie(e)}</svg>`}};z.styles=x`
    :host {
      display: inline-flex;
      width: var(--eg-icon-size, 24px);
      height: var(--eg-icon-size, 24px);
      line-height: 0;
      flex: none;
    }
    svg {
      width: 100%;
      height: 100%;
      display: block;
    }
  `,d([h()],z.prototype,"name",2),z=d([k("eg-icon")],z);function ne(s){return(s?.locale?.language??s?.language??"").toLowerCase().startsWith("en")?"en":"ru"}var Ve={status:{ringing:"\u0412\u0445\u043E\u0434\u044F\u0449\u0438\u0439 \u0432\u044B\u0437\u043E\u0432",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435\u2026",active:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",ended:"\u0412\u044B\u0437\u043E\u0432 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D",error:"\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u0430"},compact:{call:"\u0412\u044B\u0437\u043E\u0432",talk:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435\u2026",ended:"\u0417\u0430\u0432\u0435\u0440\u0448\u0451\u043D",error:"\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u0430"},nameFallback:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D",minimize:"\u0421\u0432\u0435\u0440\u043D\u0443\u0442\u044C",idle:{title:"\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u044B\u0437\u043E\u0432\u0430",sub:"\u0412\u0438\u0434\u0435\u043E \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u043F\u0440\u0438 \u0437\u0432\u043E\u043D\u043A\u0435 \u0432 \u0434\u043E\u043C\u043E\u0444\u043E\u043D"},action:{accept:"\u041F\u0440\u0438\u043D\u044F\u0442\u044C",reject:"\u041E\u0442\u043A\u043B\u043E\u043D\u0438\u0442\u044C",cancel:"\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u044F\u0435\u043C\u2026",hangup:"\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C",retry:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",close:"\u0417\u0430\u043A\u0440\u044B\u0442\u044C",sound:"\u0417\u0432\u0443\u043A",soundOff:"\u0417\u0432\u0443\u043A \u0432\u044B\u043A\u043B.",mic:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",micNoAccess:"\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430",micOn:"\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",micOff:"\u0412\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D"},micBanner:{no_https:{title:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D",sub:"\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 Home Assistant \u043F\u043E HTTPS, \u0447\u0442\u043E\u0431\u044B \u0433\u043E\u0432\u043E\u0440\u0438\u0442\u044C \u0432 \u0434\u043E\u043C\u043E\u0444\u043E\u043D."},denied:{title:"\u0414\u043E\u0441\u0442\u0443\u043F \u043A \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D\u0443 \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D",sub:"\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u0435 \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u0434\u043B\u044F \u044D\u0442\u043E\u0433\u043E \u0441\u0430\u0439\u0442\u0430 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430.",cta:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C"},prompt:{title:"\u041D\u0443\u0436\u0435\u043D \u0434\u043E\u0441\u0442\u0443\u043F \u043A \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D\u0443",sub:"\u041D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C\xBB, \u0447\u0442\u043E\u0431\u044B \u0432\u0430\u0441 \u0431\u044B\u043B\u043E \u0441\u043B\u044B\u0448\u043D\u043E.",cta:"\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C"}},stage:{cameraOff:{title:"\u0412\u0438\u0434\u0435\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E",sub:"\u0410\u0443\u0434\u0438\u043E\u0432\u044B\u0437\u043E\u0432 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u0442\u0441\u044F"},connectionLost:{title:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435 \u043F\u0440\u0435\u0440\u0432\u0430\u043D\u043E",sub:"\u041F\u0440\u043E\u0431\u0443\u0435\u043C \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C\u2026"},soundOffChip:"\u0417\u0432\u0443\u043A \u0432\u044B\u043A\u043B.",unmuteAria:"\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0437\u0432\u0443\u043A",unmuteCta:"\u041D\u0430\u0436\u043C\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0432\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0437\u0432\u0443\u043A"},video:{noVideo:"\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u0438\u0434\u0435\u043E",cameraUnavailable:"\u041A\u0430\u043C\u0435\u0440\u0430 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430",loading:"\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0432\u0438\u0434\u0435\u043E\u2026",playerUnavailable:"\u0412\u0438\u0434\u0435\u043E\u043F\u043B\u0435\u0435\u0440 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u2014 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 HA \u0438\u043B\u0438 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0435 advanced-camera-card"},open:{labelDefault:"\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C",opened:"\u041E\u0442\u043A\u0440\u044B\u0442\u043E",opening:"\u041E\u0442\u043A\u0440\u044B\u0432\u0430\u044E\u2026",slide:"\u041E\u0442\u043A\u0440\u044B\u0442\u044C",hold:"\u0423\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0439\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C",captionOpened:"\u0414\u0432\u0435\u0440\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u0430",captionError:"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u044C \xB7 \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",captionSlideHint:"\u0421\u0434\u0432\u0438\u043D\u044C\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C",holdAriaSuffix:"\u2014 \u0443\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0439\u0442\u0435"}},Pt={status:{ringing:"Incoming call",connecting:"Connecting\u2026",active:"In call",ended:"Call ended",error:"Call error"},compact:{call:"Call",talk:"In call",connecting:"Connecting\u2026",ended:"Ended",error:"Call error"},nameFallback:"Intercom",minimize:"Minimize",idle:{title:"No active call",sub:"Video appears when someone calls"},action:{accept:"Answer",reject:"Decline",cancel:"Cancel",connecting:"Connecting\u2026",hangup:"Hang up",retry:"Retry",close:"Close",sound:"Sound",soundOff:"Sound off",mic:"Mic",micNoAccess:"No access",micOn:"Turn microphone on",micOff:"Turn microphone off"},micBanner:{no_https:{title:"Microphone unavailable",sub:"Open Home Assistant over HTTPS to talk to the intercom."},denied:{title:"Microphone blocked",sub:"Allow the microphone for this site in your browser settings.",cta:"Retry"},prompt:{title:"Microphone access needed",sub:"Tap \u201CAllow\u201D so you can be heard.",cta:"Allow"}},stage:{cameraOff:{title:"Video unavailable",sub:"Audio call continues"},connectionLost:{title:"Connection lost",sub:"Trying to reconnect\u2026"},soundOffChip:"Sound off",unmuteAria:"Turn sound on",unmuteCta:"Tap to turn on sound"},video:{noVideo:"No active video",cameraUnavailable:"Camera unavailable",loading:"Loading video\u2026",playerUnavailable:"Video player unavailable \u2014 update HA or install advanced-camera-card"},open:{labelDefault:"Open door",opened:"Opened",opening:"Opening\u2026",slide:"Open",hold:"Hold to open",captionOpened:"Door opened",captionError:"Couldn\u2019t open \xB7 Retry",captionSlideHint:"Slide to open the door",holdAriaSuffix:"\u2014 hold"}},Ct={ru:Ve,en:Pt};function f(s){return Ct[s]??Ve}var Mt={ru:{title:"\u0421\u043E\u0431\u044B\u0442\u0438\u044F",event:{call_accepted:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D: \u043F\u0440\u0438\u043D\u044F\u0442 \u0437\u0432\u043E\u043D\u043E\u043A",call_missed:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D: \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D \u0437\u0432\u043E\u043D\u043E\u043A"},empty:"\u0421\u043E\u0431\u044B\u0442\u0438\u0439 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442",unavailable:"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0438\u0441\u0442\u043E\u0440\u0438\u044E",retry:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",refresh:"\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C",more:"\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0435\u0449\u0451",loading:"\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0438\u0441\u0442\u043E\u0440\u0438\u0438\u2026",devices:"\u0423\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430",allDevices:"\u0412\u0441\u0435 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430"},en:{title:"Events",event:{call_accepted:"Intercom: answered call",call_missed:"Intercom: missed call"},empty:"No events yet",unavailable:"Unable to load history",retry:"Retry",refresh:"Refresh",more:"Show more",loading:"Loading history\u2026",devices:"Devices",allDevices:"All devices"}};function we(s){return typeof s=="object"&&s!==null&&!Array.isArray(s)}function Ht(s){return s==="call_accepted"||s==="call_missed"}function Lt(s){let t=we(s)?s:{},e=typeof t.entity_id=="string"?t.entity_id:"",i=typeof t.source_name=="string"?t.source_name:"",n=(Array.isArray(t.events)?t.events:[]).flatMap(a=>{if(!we(a)||typeof a.event_id!="string"||a.event_id.length===0||!Ht(a.event_type)||typeof a.occurred_at!="number"||!Number.isFinite(a.occurred_at))return[];let c=typeof a.place_id=="string"?a.place_id:"",o=typeof a.source_id=="string"?a.source_id:"",g=typeof a.source_name=="string"&&a.source_name?a.source_name:i;return[{event_id:a.event_id,event_type:a.event_type,occurred_at:a.occurred_at,feed_id:e,feed_name:i,source_key:c&&o?`${e}:${c}:${o}`:e,source_name:g}]});return{entity_id:e,source_name:i,events:n,page:Number.isInteger(t.page)&&Number(t.page)>=0?Number(t.page):0,last:t.last===!0}}async function We(s,t,e){let i=await s.callWS({type:"elektronny_gorod/history",entity_id:t,page:e}),r=Lt(i);if(r.entity_id!==t)throw new Error("History response entity does not match the request");return r}function ae(s,t){let e=new Map;for(let i of[...s,...t])e.set(`${i.feed_id}:${i.event_id}`,i);return[...e.values()].sort((i,r)=>r.occurred_at-i.occurred_at)}function Fe(s,t,e){let i=new Set(e);return ae(s.filter(r=>!i.has(r.feed_id)),t)}function $e(s,t=!1){let e=new Map;for(let i of s){let r=i.source_name||i.feed_name,n=t&&i.feed_name&&i.feed_name!==r?`${r} \xB7 ${i.feed_name}`:r;i.source_key&&n&&e.set(i.source_key,{key:i.source_key,label:n})}return[...e.values()].sort((i,r)=>i.label.localeCompare(r.label,"ru"))}function Ke(s,t){return t?s.filter(e=>e.source_key===t):[...s]}function Ge(s,t,e){return s.flatMap(i=>{if(e)return[{entityId:i,page:0}];let r=t.get(i);return r?.last?[]:[{entityId:i,page:r?r.page+1:0}]})}function Ye(s,t,e){let i=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:e}),r=new Intl.DateTimeFormat(t==="en"?"en-US":"ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:e}),n=new Map;for(let a of[...s].sort((c,o)=>o.occurred_at-c.occurred_at)){let c=new Date(a.occurred_at*1e3),o=i.format(c),g=n.get(o)??{key:o,label:r.format(c),events:[]};g.events.push(a),n.set(o,g)}return[...n.values()]}function Xe(s,t,e){return new Intl.DateTimeFormat(t==="en"?"en-US":"ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:e}).format(new Date(s*1e3))}function Je(s){if(!we(s))throw new Error("eg-event-history-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'entity' \u0438\u043B\u0438 'entities'");let t=[...typeof s.entity=="string"&&s.entity?[s.entity]:[],...Array.isArray(s.entities)?s.entities:[]],e=[...new Set(t)];if(!e.length)throw new Error("eg-event-history-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'entity' \u0438\u043B\u0438 'entities'");if(e.some(i=>typeof i!="string"||!i.startsWith("event.")))throw new Error("eg-event-history-card: \u0432\u0441\u0435 'entity' \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C event-\u0441\u0443\u0449\u043D\u043E\u0441\u0442\u044F\u043C\u0438");return{entities:e,...typeof s.title=="string"&&s.title?{title:s.title}:{}}}function oe(s){return Mt[s]}var M=x`
  :host {
    --eg-primary: var(--primary-color, #03a9f4);
    --eg-success: var(--success-color, #4caf50);
    --eg-error: var(--error-color, #ef5350);
    --eg-warning: var(--warning-color, #ffb300);
    --eg-text: var(--primary-text-color, #e8e8e8);
    --eg-text-2: var(--secondary-text-color, #a6a6a6);
    --eg-text-3: var(--disabled-text-color, #787878);
    --eg-elevated: var(--secondary-background-color, #2a2a2a);
    --eg-card: var(--ha-card-background, var(--card-background-color, #1c1c1c));
    --eg-divider: var(--divider-color, #2e2e2e);
    --eg-on-fill: var(--text-primary-color, #ffffff);
    --eg-scrim: rgba(0, 0, 0, 0.72);
    --eg-r-card: 16px;
    --eg-r-md: 12px;
    --eg-r-full: 999px;
    --eg-mono: "Roboto Mono", ui-monospace, monospace;
    /* Тинты бейджей/баннеров = роль-цвет @ ~18% (эквивалент alpha 2E/1A из макета). */
    --eg-primary-bg: color-mix(in srgb, var(--eg-primary) 18%, transparent);
    --eg-success-bg: color-mix(in srgb, var(--eg-success) 18%, transparent);
    --eg-error-bg: color-mix(in srgb, var(--eg-error) 18%, transparent);
    --eg-warning-bg: color-mix(in srgb, var(--eg-warning) 18%, transparent);
  }
`,Ot={idle:"var(--eg-text-2)",ringing:"var(--eg-warning)",connecting:"var(--eg-primary)",active:"var(--eg-success)",ended:"var(--eg-text-2)",error:"var(--eg-error)"};function ke(s){return Ot[s]??"var(--eg-text-2)"}var Ze=[M,x`
    :host {
      display: block;
      container-type: inline-size;
    }
    ha-card {
      overflow: hidden;
      color: var(--eg-text);
      background: var(--eg-card);
      border-radius: var(--eg-r-card);
    }
    header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 20px 20px 12px;
    }
    h2 {
      flex: 1;
      min-width: 0;
      margin: 0;
      font-size: 24px;
      line-height: 1.2;
      font-weight: 600;
    }
    button {
      min-height: 44px;
      border: 0;
      border-radius: var(--eg-r-full);
      color: var(--eg-text);
      background: transparent;
      font: inherit;
      cursor: pointer;
    }
    button:focus-visible {
      outline: 2px solid var(--eg-primary);
      outline-offset: 2px;
    }
    button:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .refresh {
      display: inline-grid;
      width: 44px;
      place-items: center;
    }
    .refresh:hover,
    .refresh:active {
      background: var(--eg-elevated);
    }
    .refresh eg-icon {
      --eg-icon-size: 20px;
    }
    .content {
      padding: 0 16px 16px;
    }
    .filters {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      padding: 0 0 4px;
      scrollbar-width: thin;
    }
    .chip {
      min-height: 36px;
      padding: 0 14px;
      flex: none;
      color: var(--eg-text-2);
      background: var(--eg-elevated);
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
    }
    .chip.active {
      color: var(--eg-primary);
      background: var(--eg-primary-bg);
    }
    section + section {
      margin-top: 20px;
    }
    h3 {
      margin: 14px 4px 8px;
      color: var(--eg-text-2);
      font-size: 14px;
      line-height: 1.4;
      font-weight: 600;
      text-transform: capitalize;
    }
    .events {
      overflow: hidden;
      margin: 0;
      padding: 0;
      border: 1px solid var(--eg-divider);
      border-radius: var(--eg-r-md);
      list-style: none;
    }
    .event {
      display: grid;
      grid-template-columns: 44px minmax(0, 1fr) auto;
      align-items: center;
      gap: 12px;
      min-height: 72px;
      padding: 8px 12px;
      box-sizing: border-box;
    }
    .event + .event {
      border-top: 1px solid var(--eg-divider);
    }
    .event-icon {
      display: grid;
      width: 44px;
      height: 44px;
      place-items: center;
      border-radius: var(--eg-r-md);
      color: var(--eg-success);
      background: var(--eg-success-bg);
    }
    .event.missed .event-icon {
      color: var(--eg-error);
      background: var(--eg-error-bg);
    }
    .event-icon eg-icon {
      --eg-icon-size: 22px;
    }
    .event-copy {
      display: flex;
      min-width: 0;
      flex-direction: column;
      gap: 3px;
    }
    .event-title {
      overflow: hidden;
      font-size: 15px;
      line-height: 1.3;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .source {
      overflow: hidden;
      color: var(--eg-text-2);
      font-size: 13px;
      line-height: 1.3;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    time {
      color: var(--eg-text-2);
      font-size: 13px;
      font-variant-numeric: tabular-nums;
    }
    .state {
      display: grid;
      min-height: 144px;
      padding: 20px;
      place-items: center;
      color: var(--eg-text-2);
      text-align: center;
    }
    .state.error {
      gap: 8px;
      color: var(--eg-error);
    }
    .retry,
    .more {
      padding: 0 18px;
      color: var(--eg-primary);
      background: var(--eg-primary-bg);
      font-weight: 600;
    }
    footer {
      display: flex;
      padding-top: 16px;
      justify-content: center;
    }
    .inline-error {
      margin: 12px 4px 0;
      color: var(--eg-error);
      font-size: 13px;
      text-align: center;
    }
    .spin {
      animation: spin 900ms linear infinite;
    }
    .skeleton {
      width: 100%;
    }
    .skeleton-line {
      height: 64px;
      border-radius: var(--eg-r-md);
      background: var(--eg-elevated);
      animation: pulse 1.4s ease-in-out infinite alternate;
    }
    .skeleton-line + .skeleton-line {
      margin-top: 8px;
    }
    @container (min-width: 640px) {
      .content {
        padding-right: 20px;
        padding-left: 20px;
      }
      .event {
        min-height: 76px;
        padding-right: 16px;
        padding-left: 16px;
      }
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    @keyframes pulse {
      to { opacity: 0.55; }
    }
    @media (prefers-reduced-motion: reduce) {
      .spin,
      .skeleton-line { animation: none; }
    }
  `];var S=class extends b{constructor(){super(...arguments);this._events=[];this._selectedSource="";this._loading=!1;this._loaded=!1;this._error="";this._loadedEntitiesKey="";this._feedStates=new Map;this._refresh=()=>{this._loading||this._loadPages(!0)};this._more=()=>{!this._loading&&!this._allLast&&this._loadPages(!1)}}setConfig(e){this._config=Je(e)}getCardSize(){return 5}static getStubConfig(){return{entities:["event.account_123456_place_7890_event_history"]}}updated(e){if(!e.has("hass")&&!e.has("_config"))return;let i=this._config?.entities,r=i?.join("\0")??"";!this.hass||!i?.length||r===this._loadedEntitiesKey||(this._loadedEntitiesKey=r,this._events=[],this._selectedSource="",this._feedStates=new Map,this._loaded=!1,this._loadPages(!0))}get _lang(){return ne(this.hass)}get _allLast(){let e=this._config?.entities??[];return e.length>0&&e.every(i=>this._feedStates.get(i)?.last===!0)}async _loadPages(e){let i=this.hass,r=this._config?.entities;if(!i||!r?.length)return;let n=r.join("\0"),a=Ge(r,this._feedStates,e);if(a.length){this._loading=!0,this._error="";try{let c=await Promise.allSettled(a.map(({entityId:_,page:w})=>We(i,_,w)));if(this._loadedEntitiesKey!==n)return;let o=[],g=!1,v=!1,u=[];if(c.forEach((_,w)=>{if(_.status==="rejected"){g=!0;return}v=!0,o=ae(o,_.value.events);let P=a[w]?.entityId;P&&(u.push(P),this._feedStates.set(P,{page:_.value.page,last:_.value.last}))}),v){this._events=e?Fe(this._events,o,u):ae(this._events,o);let _=$e(this._events,r.length>1);this._selectedSource&&!_.some(w=>w.key===this._selectedSource)&&(this._selectedSource="")}g&&(this._error=oe(this._lang).unavailable),this._loaded=!0}catch{this._loadedEntitiesKey===n&&(this._error=oe(this._lang).unavailable)}finally{this._loadedEntitiesKey===n&&(this._loading=!1,this._loaded=!0)}}}render(){let e=oe(this._lang),i=$e(this._events,(this._config?.entities.length??0)>1),r=Ke(this._events,this._selectedSource),n=Ye(r,this._lang);return l`
      <ha-card>
        <header>
          <h2>${this._config?.title??e.title}</h2>
          <button
            class="refresh"
            aria-label=${e.refresh}
            title=${e.refresh}
            ?disabled=${this._loading}
            @click=${this._refresh}
          ><eg-icon class=${this._loading?"spin":""} name="refresh-cw"></eg-icon></button>
        </header>
        <div class="content" aria-live="polite">
          ${i.length>1?this._renderFilters(i,e):p}
          ${this._renderBody(n,e,i)}
          ${this._loaded&&this._error?l`<p class="inline-error" role="alert">${this._error}</p>`:p}
          ${this._loaded&&!this._allLast?l`<footer><button class="more" ?disabled=${this._loading} @click=${this._more}>
                ${this._loading?e.loading:e.more}
              </button></footer>`:p}
        </div>
      </ha-card>
    `}_renderBody(e,i,r){return!this._loaded&&this._loading?l`<div class="state" role="status" aria-label=${i.loading}>
        <div class="skeleton"><div class="skeleton-line"></div><div class="skeleton-line"></div></div>
      </div>`:!this._events.length&&this._error?l`<div class="state error" role="alert">
        <span>${this._error}</span>
        <button class="retry" @click=${this._refresh}>${i.retry}</button>
      </div>`:e.length?l`${e.map(n=>l`
      <section aria-labelledby="day-${n.key}">
        <h3 id="day-${n.key}">${n.label}</h3>
        <ul class="events">
          ${n.events.map(a=>this._renderEvent(a,i,r))}
        </ul>
      </section>
    `)}`:l`<div class="state">${i.empty}</div>`}_renderEvent(e,i,r){let n=e.event_type==="call_missed",a=new Date(e.occurred_at*1e3),c=r.find(o=>o.key===e.source_key)?.label??e.source_name;return l`<li class="event ${n?"missed":"accepted"}">
      <span class="event-icon"><eg-icon name=${n?"phone-off":"phone"}></eg-icon></span>
      <span class="event-copy">
        <span class="event-title">${i.event[e.event_type]}</span>
        ${c?l`<span class="source">${c}</span>`:p}
      </span>
      <time datetime=${a.toISOString()}>${Xe(e.occurred_at,this._lang)}</time>
    </li>`}_renderFilters(e,i){return l`<div class="filters" aria-label=${i.devices}>
      <button
        class="chip ${this._selectedSource?"":"active"}"
        aria-pressed=${this._selectedSource?"false":"true"}
        @click=${()=>{this._selectedSource=""}}
      >${i.allDevices}</button>
      ${e.map(r=>l`<button
        class="chip ${this._selectedSource===r.key?"active":""}"
        aria-pressed=${this._selectedSource===r.key?"true":"false"}
        @click=${()=>{this._selectedSource=r.key}}
      >${r.label}</button>`)}
    </div>`}};S.styles=Ze,d([h({attribute:!1})],S.prototype,"hass",2),d([m()],S.prototype,"_config",2),d([m()],S.prototype,"_events",2),d([m()],S.prototype,"_selectedSource",2),d([m()],S.prototype,"_loading",2),d([m()],S.prototype,"_loaded",2),d([m()],S.prototype,"_error",2),S=d([k("eg-event-history-card")],S);var Ut=new Set(["idle","ringing","connecting","active","ended","error"]);function Qe(s){return s&&Ut.has(s)?s:"idle"}var B={visible:!1,video:"none",actions:[],showOpen:!1,showTimer:!1,showAnswerWindow:!1,busy:!1,isError:!1};function et(s){switch(s){case"ringing":return{...B,visible:!0,video:"doorbell",actions:["reject","accept"],showOpen:!0,showAnswerWindow:!0};case"connecting":return{...B,visible:!0,video:"doorbell",actions:["cancel","connecting"],showOpen:!0,busy:!0};case"active":return{...B,visible:!0,video:"call",actions:["mic","sound","hangup"],showOpen:!0,showTimer:!0};case"error":return{...B,visible:!0,video:"none",actions:["retry","hangup"],showOpen:!0,isError:!0};case"ended":return{...B,visible:!0,video:"call",actions:["close"],showOpen:!0};default:return{...B}}}function tt(s,t){if(s==="call")return t.camera;if(s==="doorbell")return t.doorbell_camera??t.camera}var E=class extends b{constructor(){super(...arguments);this.muted=!1;this.uiLang="ru";this._provider="pending"}connectedCallback(){super.connectedCallback(),this._resolveProvider()}async _resolveProvider(){if(customElements.get("ha-camera-stream")){this._provider="ha";return}try{await window.loadCardHelpers?.()}catch{}customElements.get("ha-camera-stream")?this._provider="ha":customElements.get("webrtc-camera")?this._provider="webrtc":this._provider="none"}updated(e){this._provider==="webrtc"&&this._syncWebrtc(e)}_syncWebrtc(e){let i=this.renderRoot.querySelector("#webrtc-host");if(!(!i||!this.entity||!this.hass))if(e.has("entity")||e.has("_provider")||e.has("muted")||!this._webrtcEl){i.replaceChildren();let r=document.createElement("webrtc-camera");r.setConfig({entity:this.entity,muted:this.muted}),r.hass=this.hass,i.appendChild(r),this._webrtcEl=r}else this._webrtcEl.hass=this.hass}render(){let e=f(this.uiLang).video;if(!this.entity||!this.hass)return this._frame("video-off",e.noVideo);let i=this.hass.states[this.entity];if(!i)return this._frame("video-off",e.cameraUnavailable);switch(this._provider){case"pending":return this._frame("video-off",e.loading);case"ha":return l`
          <ha-camera-stream
            .hass=${this.hass}
            .stateObj=${i}
            .muted=${this.muted}
          ></ha-camera-stream>
        `;case"webrtc":return l`<div id="webrtc-host"></div>`;default:return this._frame("video-off",e.playerUnavailable)}}_frame(e,i){return l`
      <div class="frame" role="img" aria-label=${i}>
        <eg-icon name=${e}></eg-icon>
        <span>${i}</span>
      </div>
      ${p}
    `}};E.styles=x`
    :host {
      display: block;
      width: 100%;
      height: 100%;
    }
    ha-camera-stream,
    #webrtc-host {
      display: block;
      width: 100%;
      height: 100%;
    }
    /* реальный плеер заполняет область (object-fit самого видео — по потоку) */
    .frame {
      width: 100%;
      height: 100%;
      background: var(--secondary-background-color);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: var(--secondary-text-color);
      text-align: center;
      padding: 8px;
      box-sizing: border-box;
    }
    .frame eg-icon {
      --eg-icon-size: 40px;
    }
    .frame span {
      font-size: 0.85rem;
    }
  `,d([h({attribute:!1})],E.prototype,"hass",2),d([h()],E.prototype,"entity",2),d([h({type:Boolean})],E.prototype,"muted",2),d([h()],E.prototype,"uiLang",2),d([m()],E.prototype,"_provider",2),E=d([k("eg-call-video")],E);var Dt=2;function Nt(s){let t=s?.attributes?.supported_features;return typeof t=="number"&&(t&Dt)!==0}function zt(s){return s?.attributes?.video_unavailable===!0}function it(s){return s.ended?"ended":s.isError?"connection_lost":!s.cam||s.cam.state==="unavailable"?"camera_off":s.callCamera&&!Nt(s.cam)?s.answered&&!zt(s.cam)?"video_pending":"camera_off":"live"}function rt(s){switch(s){case"video_pending":return"placeholder-pending";case"camera_off":return"placeholder-camera";case"connection_lost":return"placeholder-connection";case"ended":return"dimmed";default:return"video"}}function st(s){return rt(s)==="video"}var $=class extends b{constructor(){super(...arguments);this.muted=!1;this.live=!1;this.soundOff=!1;this.stageState="live";this.audioBlocked=!1;this.uiLang="ru";this._unmute=()=>{this.dispatchEvent(new CustomEvent("unmute",{bubbles:!0,composed:!0}))}}render(){let e=f(this.uiLang),i=rt(this.stageState);return i==="placeholder-pending"?this._placeholder("loader-circle","muted",f(this.uiLang).video.loading,""):i==="placeholder-camera"?this._placeholder("video-off","muted",e.stage.cameraOff.title,e.stage.cameraOff.sub):i==="placeholder-connection"?this._placeholder("wifi-off","err",e.stage.connectionLost.title,e.stage.connectionLost.sub):l`
      ${i==="video"?l`<eg-call-video .hass=${this.hass} .uiLang=${this.uiLang} .entity=${this.entity} .muted=${this.muted}></eg-call-video>`:l`<div class="dim" aria-hidden="true"></div>`}
      <div class="top">
        ${this.live?l`<span class="live"><span class="live-dot" aria-hidden="true"></span>LIVE</span>`:p}
        ${this.soundOff?l`<span class="chip"><eg-icon name="volume-x"></eg-icon>${e.stage.soundOffChip}</span>`:p}
      </div>
      ${this.audioBlocked?l`
            <button class="tap" @click=${this._unmute} aria-label=${e.stage.unmuteAria}></button>
            <span class="cta" aria-hidden="true">
              <eg-icon name="volume-x"></eg-icon>${e.stage.unmuteCta}
            </span>
          `:p}
    `}_placeholder(e,i,r,n){return l`
      <div class="fallback ${i}" role="img" aria-label=${r}>
        <eg-icon name=${e}></eg-icon>
        <span class="fb-title">${r}</span>
        ${n?l`<span class="fb-sub">${n}</span>`:p}
      </div>
    `}};$.styles=[M,x`
      :host {
        position: absolute;
        inset: 0;
        display: block;
      }
      eg-call-video {
        position: absolute;
        inset: 0;
      }
      .dim {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.5);
      }
      /* верхний ряд оверлеев: LIVE (слева) + чип звука (справа) */
      .top {
        position: absolute;
        top: calc(12px * var(--eg-scale, 1));
        left: calc(12px * var(--eg-scale, 1));
        right: calc(12px * var(--eg-scale, 1));
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        pointer-events: none;
      }
      .live {
        display: inline-flex;
        align-items: center;
        gap: calc(6px * var(--eg-scale, 1));
        padding: calc(3px * var(--eg-scale, 1)) calc(9px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: rgba(211, 47, 47, 0.88);
        color: #fff;
        font-size: calc(10px * var(--eg-scale, 1));
        font-weight: 600;
        letter-spacing: 0.04em;
      }
      .live-dot {
        width: calc(6px * var(--eg-scale, 1));
        height: calc(6px * var(--eg-scale, 1));
        border-radius: 50%;
        background: #fff;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: calc(6px * var(--eg-scale, 1));
        padding: calc(5px * var(--eg-scale, 1)) calc(10px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: rgba(0, 0, 0, 0.63);
        color: #fff;
        font-size: calc(11px * var(--eg-scale, 1));
      }
      .chip eg-icon {
        --eg-icon-size: calc(14px * var(--eg-scale, 1));
      }
      /* CTA «включить звук» + прозрачный tap-слой поверх всего видео */
      .tap {
        position: absolute;
        inset: 0;
        border: none;
        background: transparent;
        cursor: pointer;
        z-index: 2;
      }
      /* CTA — в НИЖНЕЙ части видео (не перекрывает лицо звонящего), UX §8/§13 */
      .cta {
        position: absolute;
        left: 50%;
        bottom: calc(16px * var(--eg-scale, 1));
        transform: translateX(-50%);
        display: inline-flex;
        align-items: center;
        gap: calc(8px * var(--eg-scale, 1));
        padding: calc(10px * var(--eg-scale, 1)) calc(18px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: var(--eg-scrim);
        color: #fff;
        font-size: calc(13px * var(--eg-scale, 1));
        font-weight: 500;
        white-space: nowrap;
        z-index: 3;
        pointer-events: none;
      }
      .cta eg-icon {
        --eg-icon-size: calc(18px * var(--eg-scale, 1));
      }
      /* плейсхолдеры (камера недоступна / связь прервана) */
      .fallback {
        position: absolute;
        inset: 0;
        background: var(--eg-card);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: calc(6px * var(--eg-scale, 1));
        text-align: center;
        padding: calc(12px * var(--eg-scale, 1));
        box-sizing: border-box;
      }
      .fallback eg-icon {
        --eg-icon-size: calc(36px * var(--eg-scale, 1));
        color: var(--eg-text-3);
      }
      .fallback.err eg-icon {
        color: var(--eg-error);
      }
      .fb-title {
        font-size: calc(15px * var(--eg-scale, 1));
        color: var(--eg-text);
      }
      .fb-sub {
        font-size: calc(12px * var(--eg-scale, 1));
        color: var(--eg-text-2);
      }
    `],d([h({attribute:!1})],$.prototype,"hass",2),d([h()],$.prototype,"entity",2),d([h({type:Boolean})],$.prototype,"muted",2),d([h({type:Boolean})],$.prototype,"live",2),d([h({type:Boolean})],$.prototype,"soundOff",2),d([h()],$.prototype,"stageState",2),d([h({type:Boolean})],$.prototype,"audioBlocked",2),d([h()],$.prototype,"uiLang",2),$=d([k("eg-call-stage")],$);function at(s){return s<0?0:s>1?1:s}function Bt(s,t,e,i){let r=Math.max(1,e-i);return at((s-t-i/2)/r)}function jt(s,t){return at(s/Math.max(1,t))}var qt=.92,It=800,nt=68,A=class extends b{constructor(){super(...arguments);this.mode="hold";this.disabled=!1;this.label="";this.uiLang="ru";this.status="idle";this._progress=0;this._arming=!1;this._raf=0;this._holdStart=0;this._trackRect=null;this._knobW=nt;this._holdTick=()=>{if(this._progress=jt(performance.now()-this._holdStart,It),this._progress>=1){this._commit();return}this._raf=requestAnimationFrame(this._holdTick)};this._onHoldDown=e=>{this.disabled||(e.target.setPointerCapture?.(e.pointerId),this._arming=!0,this._holdStart=performance.now(),this._raf=requestAnimationFrame(this._holdTick))};this._onHoldUp=()=>{this._progress<1&&this._reset()};this._onSlideDown=e=>{if(this.disabled)return;let i=e.currentTarget.closest(".track");this._trackRect=i?.getBoundingClientRect()??null;let r=i?.querySelector(".knob");this._knobW=r?.getBoundingClientRect().width||nt,e.target.setPointerCapture?.(e.pointerId),this._arming=!0};this._onSlideMove=e=>{!this._arming||!this._trackRect||(this._progress=Bt(e.clientX,this._trackRect.left,this._trackRect.width,this._knobW))};this._onSlideUp=()=>{this._progress>=qt?this._commit():this._reset()};this._onTap=()=>{this.disabled||this._fireOpen()}}get _ariaLabel(){return this.label||f(this.uiLang).open.labelDefault}disconnectedCallback(){super.disconnectedCallback(),this._reset()}updated(e){e.has("status")&&(this.status==="idle"||this.status==="error")&&(this._progress=0)}_fireOpen(){this.dispatchEvent(new CustomEvent("open",{bubbles:!0,composed:!0}))}_reset(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=0,this._trackRect=null}_commit(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=1,this._trackRect=null,this._fireOpen()}render(){let e=this.mode==="tap"?this._renderTap():this.mode==="slide"?this._renderSlide():this._renderHold();return l`
      <div class="wrap" style="--eg-prog:${this._vp()}">
        ${e}
        ${this._caption()}
      </div>
    `}_caption(){let e=f(this.uiLang).open,i="",r="";return this.status==="opened"?(i=e.captionOpened,r="st-opened"):this.status==="error"?(i=e.captionError,r="st-error"):this.status==="opening"?i="":this.mode==="slide"&&(i=e.captionSlideHint),l`<span class="caption ${r}">${i||l`&nbsp;`}</span>`}_labelText(){let e=f(this.uiLang).open;return this.status==="opened"?e.opened:this.status==="opening"?e.opening:this.mode==="slide"?e.slide:e.hold}_barIcon(){return this.status==="opening"?"loader-circle":this.status==="opened"?"lock-open":"key-round"}_knobIcon(){return this.status==="opening"?"loader-circle":"key-round"}_vp(){return this.status==="opening"||this.status==="opened"?1:this._progress}_statusClass(){return this.status==="opened"?"st-opened":this.status==="opening"?"st-opening":this.status==="error"?"st-error":""}_renderTap(){return l`
      <button class="pill tap ${this._statusClass()}" ?disabled=${this.disabled} @click=${this._onTap}
              aria-label=${this._ariaLabel}>
        <div class="fill"></div>
        <span class="content"><eg-icon name=${this._barIcon()}></eg-icon>${this._labelText()}</span>
      </button>
    `}_renderHold(){return l`
      <button
        class="pill hold ${this._arming?"arming":""} ${this._statusClass()}"
        ?disabled=${this.disabled}
        aria-label="${this._ariaLabel} ${f(this.uiLang).open.holdAriaSuffix}"
        @pointerdown=${this._onHoldDown}
        @pointerup=${this._onHoldUp}
        @pointercancel=${this._onHoldUp}
        @pointerleave=${this._onHoldUp}
      >
        <div class="fill"></div>
        <span class="content"><eg-icon name=${this._barIcon()}></eg-icon>${this._labelText()}</span>
      </button>
    `}_renderSlide(){return l`
      <div
        class="track ${this._statusClass()} ${this._arming?"dragging":""}"
        role="slider"
        aria-label=${this._ariaLabel}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow=${Math.round(this._vp()*100)}
      >
        <eg-icon class="lock-under" name="lock"></eg-icon>
        <eg-icon class="end" name="lock-open"></eg-icon>
        <div class="fill"></div>
        <span class="label">${this._labelText()}</span>
        <div
          class="knob ${this.disabled?"off":""} ${this.status==="opening"?"loading":""}"
          @pointerdown=${this._onSlideDown}
          @pointermove=${this._onSlideMove}
          @pointerup=${this._onSlideUp}
          @pointercancel=${this._onSlideUp}
        >
          <eg-icon name=${this._knobIcon()}></eg-icon>
        </div>
      </div>
    `}};A.styles=[M,x`
      :host {
        display: block;
      }
      .wrap {
        display: flex;
        flex-direction: column;
        gap: calc(8px * var(--eg-scale, 1));
        align-items: center;
        width: 100%;
      }
      /* ---- общая заливка-прогресс ---- */
      .fill {
        position: absolute;
        inset: 0 auto 0 0;
        width: calc(var(--eg-prog, 0) * 100%);
        background: var(--eg-primary);
        opacity: 0.15;
        transition: width 0.2s ease;
      }
      /* ---- slide: трек 300×80 в масштабе 1 (макет: центрирован, не на всю
         ширину); при --eg-scale трек/ключ растут пропорционально, ширина не
         превышает контейнер (min(...,100%)) — на панели слайдер крупный ---- */
      .track {
        position: relative;
        width: min(calc(300px * var(--eg-scale, 1)), 100%);
        height: calc(80px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        touch-action: none;
        user-select: none;
      }
      /* в покое заливки нет (иначе «залипло»); появляется только при перетаскивании */
      .track .fill {
        width: 0;
      }
      /* при drag правый край заливки строго = центр ключа (не обгоняет) */
      .track.dragging .fill {
        width: calc(
          40px * var(--eg-scale, 1) + var(--eg-prog, 0) * (100% - 80px * var(--eg-scale, 1))
        );
        transition: none;
      }
      /* открытие (loading): доведено до конца — заливка на всю ширину + пульс */
      .track.st-opening .fill {
        width: 100%;
        background: var(--eg-primary);
        opacity: 0.15;
        animation: eg-pulse 1.1s ease-in-out infinite;
      }
      /* закрытый замок под ключом (проявляется при отъезде): иконка 20, центр под ключом */
      .lock-under {
        position: absolute;
        left: calc(30px * var(--eg-scale, 1));
        top: 50%;
        transform: translateY(-50%);
        --eg-icon-size: calc(20px * var(--eg-scale, 1));
        color: var(--eg-text-3);
        z-index: 0;
      }
      /* торец: открытый замок (макет: иконка 20, центр 28px от правого края) */
      .end {
        position: absolute;
        right: calc(18px * var(--eg-scale, 1));
        top: 50%;
        transform: translateY(-50%);
        --eg-icon-size: calc(20px * var(--eg-scale, 1));
        color: var(--eg-text-3);
        z-index: 0;
      }
      .track .label {
        position: relative;
        z-index: 1;
        font-size: calc(17px * var(--eg-scale, 1));
        font-weight: 600;
        color: var(--eg-text);
      }
      .knob {
        position: absolute;
        top: calc(6px * var(--eg-scale, 1));
        left: calc(6px * var(--eg-scale, 1) + var(--eg-prog, 0) * (100% - 80px * var(--eg-scale, 1)));
        width: calc(68px * var(--eg-scale, 1));
        height: calc(68px * var(--eg-scale, 1));
        border-radius: 50%;
        background: var(--eg-primary);
        color: var(--eg-on-fill);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: grab;
        touch-action: none;
        z-index: 2;
        --eg-icon-size: calc(28px * var(--eg-scale, 1));
        transition: left 0.18s ease;
      }
      .track.dragging .knob {
        transition: none;
        cursor: grabbing;
      }
      .knob.off {
        opacity: 0.5;
      }
      /* slide success: зелёный трек + «Открыто» + ключ справа */
      .track.st-opened .fill {
        background: var(--eg-success);
        opacity: 1;
        width: 100%;
      }
      .track.st-opened .label {
        color: var(--eg-on-fill);
      }
      .track.st-opened .knob {
        background: var(--eg-success);
      }
      /* success: ключ-knob уехал вправо и накрыл торец — торец прячем */
      .track.st-opened .end {
        display: none;
      }
      /* ---- hold/tap: outlined-пилюля, контент неподвижен, заливка бежит ---- */
      .pill {
        position: relative;
        width: 100%;
        min-height: calc(64px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        border: 2px solid var(--eg-primary);
        background: transparent;
        color: var(--eg-text);
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        cursor: pointer;
        touch-action: none;
        user-select: none;
        font: inherit;
        padding: 0 calc(16px * var(--eg-scale, 1));
      }
      .pill.arming .fill {
        transition: none;
      }
      .pill .fill {
        opacity: 0.2;
      }
      .pill .content {
        position: relative;
        z-index: 1;
        display: inline-flex;
        align-items: center;
        gap: calc(8px * var(--eg-scale, 1));
        font-size: calc(17px * var(--eg-scale, 1));
        font-weight: 600;
        --eg-icon-size: calc(24px * var(--eg-scale, 1));
      }
      .pill[disabled] {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .pill.st-opened {
        border-color: var(--eg-success);
      }
      .pill.st-opened .fill {
        background: var(--eg-success);
        opacity: 1;
        width: 100%;
      }
      .pill.st-opened .content {
        color: var(--eg-on-fill);
      }
      /* ---- подпись под контролом ---- */
      .caption {
        font-size: calc(12px * var(--eg-scale, 1));
        color: var(--eg-text-3);
        text-align: center;
      }
      .caption.st-opened {
        color: var(--eg-success);
      }
      .caption.st-error {
        color: var(--eg-error);
      }
      /* спиннер на ключе слайдера / иконке пилюли во время открытия */
      .knob.loading eg-icon,
      .pill.st-opening .content eg-icon {
        animation: eg-spin 0.8s linear infinite;
      }
      @keyframes eg-spin {
        to {
          transform: rotate(360deg);
        }
      }
      @keyframes eg-pulse {
        0%,
        100% {
          opacity: 0.12;
        }
        50% {
          opacity: 0.26;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .fill,
        .knob {
          transition: none;
        }
        .knob.loading eg-icon,
        .pill.st-opening .content eg-icon,
        .track.st-opening .fill {
          animation: none;
        }
      }
    `],d([h()],A.prototype,"mode",2),d([h({type:Boolean})],A.prototype,"disabled",2),d([h()],A.prototype,"label",2),d([h()],A.prototype,"uiLang",2),d([h()],A.prototype,"status",2),d([m()],A.prototype,"_progress",2),d([m()],A.prototype,"_arming",2),A=d([k("eg-open-control")],A);function ot(s,t,e=!1){return!t||s==="denied"?!1:s==="granted"||e}function ct(s,t,e){return s?t==="denied"?"denied":t==="prompt"&&!e?"prompt":"none":"no_https"}var X=class X{constructor(t,e=()=>{}){this._getConn=t;this._onChange=e;this.active=!1;this.lastError=""}hasGrantedBefore(){try{return typeof localStorage<"u"&&localStorage.getItem(X._GRANT_KEY)==="1"}catch{return!1}}markGranted(){try{typeof localStorage<"u"&&localStorage.setItem(X._GRANT_KEY,"1")}catch{}}async queryPermission(){try{return(await navigator.permissions?.query({name:"microphone"}))?.state??"unknown"}catch{return"unknown"}}get secure(){return typeof window<"u"&&window.isSecureContext===!0}async start(){if(this.active)return;let t=this._getConn();if(!t){this._fail("\u043D\u0435\u0442 \u0441\u0432\u044F\u0437\u0438 \u0441 Home Assistant");return}if(!navigator.mediaDevices?.getUserMedia){this._fail("\u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D (\u043D\u0443\u0436\u0435\u043D HTTPS-origin)");return}try{let e=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!0,noiseSuppression:!0,autoGainControl:!0}}),i=window.AudioContext||window.webkitAudioContext,r=new i,n=r.sampleRate;await this._subscribing?.catch(()=>{}),this._validSub(t,n)||await this._subscribe(t,n),await r.audioWorklet.addModule(this._workletUrl());let a=new AudioWorkletNode(r,"eg-pcm-int16",{numberOfOutputs:0});a.port.onmessage=o=>{this._sendFrame(o.data,n,a)};let c=r.createMediaStreamSource(e);c.connect(a),this._ctx={ac:r,stream:e,node:a,src:c},this.active=!0,this.lastError="",this.markGranted(),this._onChange()}catch(e){this._fail(e instanceof Error?e.message:String(e))}}stop(){let t=this._ctx;if(t){try{t.node.port.onmessage=null,t.node.disconnect(),t.src.disconnect()}catch{}try{t.stream.getTracks().forEach(e=>e.stop())}catch{}try{t.ac.close()}catch{}}if(this._ctx=void 0,this.active=!1,this._wUrl){try{URL.revokeObjectURL(this._wUrl)}catch{}this._wUrl=void 0}this._onChange()}_validSub(t,e){let i=this._sub;if(!(!i||!t.socket||i.socket!==t.socket||i.sampleRate!==e))return i}_subscribe(t,e){let i=(async()=>{try{let n={handlerId:(await t.sendMessagePromise({type:"elektronny_gorod/intercom_uplink",sample_rate:e})).handler_id,sampleRate:e,socket:t.socket};return this._sub=n,n}finally{this._subscribing=void 0}})();return this._subscribing=i,i}_sendFrame(t,e,i){let r=this._getConn(),n=r?.socket;if(!r||!n||n.readyState!==1)return;let a=this._validSub(r,e);if(!a){this._subscribing||this._subscribe(r,e).catch(o=>{this._ctx?.node===i&&this._fail(o instanceof Error?o.message:String(o))});return}let c=new Uint8Array(1+t.byteLength);c[0]=a.handlerId,c.set(new Uint8Array(t.buffer),1),n.send(c)}_fail(t){this.lastError=t,this.stop()}_workletUrl(){if(this._wUrl)return this._wUrl;let t=`
      class EgPcmInt16 extends AudioWorkletProcessor {
        process(inputs) {
          const ch = inputs[0] && inputs[0][0];
          if (ch && ch.length) {
            const i16 = new Int16Array(ch.length);
            for (let i = 0; i < ch.length; i++) {
              const s = Math.max(-1, Math.min(1, ch[i]));
              i16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
            }
            this.port.postMessage(i16, [i16.buffer]);
          }
          return true;
        }
      }
      registerProcessor("eg-pcm-int16", EgPcmInt16);`;return this._wUrl=URL.createObjectURL(new Blob([t],{type:"application/javascript"})),this._wUrl}};X._GRANT_KEY="eg-intercom-mic-granted";var ce=X;var Vt=new Set(["slide","hold","tap"]);function lt(s,t){return s&&Vt.has(s)?s:t?"slide":"hold"}function dt(){return typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(pointer: coarse)").matches}var le=new Set(["ringing","connecting","active","error"]),Wt=6e3,Ft=3e3,pt=3e4,Kt=2500,y=class extends b{constructor(){super(...arguments);this._config={};this._muted=!1;this._audioBlocked=!1;this._micActive=!1;this._micPerm="unknown";this._openStatus="idle";this._now=Date.now();this._ringingSince=0;this._errDismissed=new Set;this._endedEntity="";this._endedDuration="";this._doorbells=[];this._openAction="hold";this._prevKey="";this._prevPhases=new Map;this._mic=new ce(()=>this.hass?.connection,()=>{this._micActive=this._mic.active,this.requestUpdate()});this._clearEnded=()=>{this._endedHide&&(clearTimeout(this._endedHide),this._endedHide=void 0),this._endedEntity="",this.requestUpdate()};this._unmute=()=>{this._muted=!1,this._audioBlocked=!1};this._answer=()=>{this.hass?.callService("elektronny_gorod","answer")};this._hangup=()=>{this.hass?.callService("elektronny_gorod","hangup")};this._toggleMute=()=>{this._muted=!this._muted};this._toggleMic=async()=>{this._mic.active?this._mic.stop():await this._mic.start(),this._micPerm=await this._mic.queryPermission()};this._open=async()=>{let e=this._active?.lock;if(!(!e||!this.hass)){this._openStatus="opening";try{await this.hass.callService("lock","unlock",{entity_id:e}),this._openStatus="opened"}catch{this._openStatus="error"}this._openReset&&clearTimeout(this._openReset),this._openReset=window.setTimeout(()=>{this._openStatus="idle",this.requestUpdate()},Ft)}};this._dismiss=()=>{this.dispatchEvent(new CustomEvent("eg-dismiss",{bubbles:!0,composed:!0}))};this._retry=()=>{this.hass?.callService("elektronny_gorod","answer")}}setConfig(e){let i=e?.doorbells??(e?.call_state?[{call_state:e.call_state,doorbell_camera:e.doorbell_camera,lock:e.lock,name:e.name,address:e.address}]:[]);if(!i.length||i.some(r=>!r.call_state))throw new Error("eg-intercom-call-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'doorbells' (\u0441 call_state) \u0438\u043B\u0438 'call_state'");this._config=e,this._doorbells=i,this._openAction=lt(e.open_action,dt())}getCardSize(){return 8}static getStubConfig(){return{camera:"",doorbells:[{call_state:"",doorbell_camera:"",lock:""}]}}disconnectedCallback(){super.disconnectedCallback(),this._mic.stop(),this._stopTick(),this._errHide&&clearTimeout(this._errHide),this._openReset&&clearTimeout(this._openReset),this._endedHide&&clearTimeout(this._endedHide)}_phaseOf(e){let i=this.hass?.states[e.call_state]?.state;return Qe(i)}get _active(){let e=this._doorbells.find(i=>le.has(this._phaseOf(i))&&!this._errDismissed.has(i.call_state));if(e)return e;if(this._endedEntity)return this._doorbells.find(i=>i.call_state===this._endedEntity)}get _phase(){let e=this._active;if(!e)return"idle";let i=this._phaseOf(e);return le.has(i)?i:e.call_state===this._endedEntity?"ended":"idle"}get _intercomName(){let e=this._active;if(e?.name)return e.name;let r=(e?this.hass?.states[e.call_state]?.attributes:void 0)?.intercom_name;return(typeof r=="string"?r.replace(/\s+/g," ").trim():"")||this._config.name||f(this._lang).nameFallback}get _address(){return this._active?.address??this._config.address??""}get _lang(){return ne(this.hass)}get _startedAtMs(){let e=this._active,i=e?this.hass?.states[e.call_state]?.attributes?.started_at:void 0;if(typeof i!="string")return;let r=Date.parse(i);return Number.isNaN(r)?void 0:r}willUpdate(e){if(!e.has("hass"))return;for(let n of this._doorbells){let a=this._phaseOf(n),c=this._prevPhases.get(n.call_state);this._prevPhases.set(n.call_state,a),this._errDismissed.has(n.call_state)&&a!=="error"&&this._errDismissed.delete(n.call_state),a==="ended"&&c!==void 0&&le.has(c)&&c!=="error"&&this._enterEnded(n),this._endedEntity===n.call_state&&le.has(a)&&this._clearEnded()}let i=this._active,r=i?`${i.call_state}|${this._phase}`:"idle";r!==this._prevKey&&(this._onPhase(this._phase,i),this._prevKey=r)}_enterEnded(e){this._endedDuration=this._durationOf(e),this._endedEntity=e.call_state,this._endedHide&&clearTimeout(this._endedHide),this._endedHide=window.setTimeout(()=>this._clearEnded(),Kt)}_durationOf(e){let i=this.hass?.states[e.call_state]?.attributes?.started_at;if(typeof i!="string")return"";let r=Date.parse(i);return Number.isNaN(r)?"":this._mmss(Math.max(0,Math.floor((Date.now()-r)/1e3)))}_onPhase(e,i){e==="active"?this._enterActive():e==="ringing"?(this._ringingSince=Date.now(),this._startTick()):this._exitActive(),e==="error"&&i&&this._scheduleErrDismiss(i.call_state),(e==="idle"||e==="ringing")&&(this._openStatus="idle")}async _enterActive(){if(this._muted=!1,this._audioBlocked=this._detectAudioBlocked(),this._startTick(),this._config.mic===!1||(this._micPerm=await this._mic.queryPermission(),this._phase!=="active"))return;this._config.mic_autostart!==!1&&ot(this._micPerm,this._mic.secure,this._mic.hasGrantedBefore())&&(await this._mic.start(),this._micPerm=await this._mic.queryPermission())}_detectAudioBlocked(){let e=navigator.userActivation;return e?!e.hasBeenActive:!1}_exitActive(){this._mic.stop(),this._stopTick(),this._audioBlocked=!1}_startTick(){this._stopTick(),this._now=Date.now(),this._tick=window.setInterval(()=>{this._now=Date.now()},1e3)}_stopTick(){this._tick&&(clearInterval(this._tick),this._tick=void 0)}_scheduleErrDismiss(e){this._errHide&&clearTimeout(this._errHide),this._errHide=window.setTimeout(()=>{this._errDismissed=new Set(this._errDismissed).add(e),this.requestUpdate()},Wt)}_timerText(){let e=this._startedAtMs;if(e===void 0)return"";let i=Math.max(0,Math.floor((this._now-e)/1e3));return this._mmss(i)}_mmss(e){let i=String(Math.floor(e/60)).padStart(2,"0"),r=String(e%60).padStart(2,"0");return`${i}:${r}`}_answerWindow(){if(!this._ringingSince)return{text:"",fraction:0};let e=Math.max(0,pt-(this._now-this._ringingSince)),i=Math.ceil(e/1e3);return{text:`${Math.floor(i/60)}:${String(i%60).padStart(2,"0")}`,fraction:e/pt}}_stageState(e,i,r){return it({ended:r==="ended",isError:e.isError,callCamera:i!==void 0&&i===this._config.camera,answered:r==="active",cam:i?this.hass?.states[i]:void 0})}get _micBanner(){return this._config.mic===!1||this._phase!=="active"||this._micActive?"none":ct(this._mic.secure,this._micPerm,this._mic.hasGrantedBefore())}get _micBlocked(){return!this._mic.secure||this._micPerm==="denied"}render(){let e=this._active;if(!e)return this._renderIdle();let i=this._phase,r=et(i),n=tt(r.video,{camera:this._config.camera,doorbell_camera:e.doorbell_camera});if(this._config.layout==="compact")return this._renderCompact(e,i,r,n);let a=this._stageState(r,n,i);return l`
      <ha-card class="phase-${i}">
        <div class="content">
          ${this._renderHeader()}
          ${this._renderStatus(r,i)}
          <div class="stage">
            <eg-call-stage
              .hass=${this.hass}
              .uiLang=${this._lang}
              .entity=${n}
              .muted=${this._muted||this._audioBlocked}
              .live=${a==="live"}
              .soundOff=${i==="active"&&this._muted&&!this._audioBlocked}
              .stageState=${a}
              .audioBlocked=${this._audioBlocked}
              @unmute=${this._unmute}
            ></eg-call-stage>
          </div>
          <div class="controls">
            ${(()=>{let c=this._micBanner;return c!=="none"?this._renderMicBanner(c):p})()}
            <div class="open-area">
              ${r.showOpen?this._renderOpen():p}
            </div>
            ${this._renderActions(r)}
          </div>
        </div>
      </ha-card>
    `}_renderHeader(){let e=this._address;return l`
      <header>
        <div class="hgroup">
          <span class="name" title=${this._intercomName}>${this._intercomName}</span>
          ${e?l`<span class="addr">${e}</span>`:p}
        </div>
        <button class="close" @click=${this._dismiss} aria-label=${f(this._lang).minimize}>
          <eg-icon name="x"></eg-icon>
        </button>
      </header>
    `}_renderStatus(e,i){let r=e.showTimer&&this._config.timer!=="off",n=e.showAnswerWindow?this._answerWindow():null;return l`
      <div class="statusrow">
        <div class="strow">
          <span class="badge" style="--badge:${ke(i)}">
            <span class="dot" aria-hidden="true"></span>
            <span>${f(this._lang).status[i]??""}</span>
          </span>
          ${n?l`<span class="countdown"><eg-icon name="timer"></eg-icon>${n.text}</span>`:r?l`<span class="timer">${this._timerText()}</span>`:i==="ended"&&this._endedDuration?l`<span class="timer ended-dur">${this._endedDuration}</span>`:p}
        </div>
        ${n?l`<div class="window"><div class="fill" style="width:${n.fraction*100}%"></div></div>`:p}
      </div>
    `}_doorbellNames(){return this._doorbells.map(e=>{let i=this.hass?.states[e.call_state]?.attributes?.intercom_name;return e.name??(typeof i=="string"?i:"")}).filter(Boolean)}_renderIdle(){let e=this._doorbellNames();return l`
      <ha-card class="idle">
        <div class="idle-box" role="status">
          <div class="idle-ico"><eg-icon name="door-closed"></eg-icon></div>
          <div class="idle-title">${this._config.idle_text??f(this._lang).idle.title}</div>
          <div class="idle-sub">${f(this._lang).idle.sub}</div>
          ${e.length?l`<div class="idle-chips">
                ${e.map(i=>l`<span class="chip"><eg-icon name="door-open"></eg-icon>${i}</span>`)}
              </div>`:p}
        </div>
      </ha-card>
    `}_renderCompact(e,i,r,n){let a=this._stageState(r,n,i);return l`
      <ha-card class="compact phase-${i}">
        <div class="cx-thumb">
          ${st(a)?l`<eg-call-video .hass=${this.hass} .entity=${n} .muted=${!0}></eg-call-video>`:p}
          ${a==="live"?l`<span class="cx-live">LIVE</span>`:p}
        </div>
        <div class="cx-info">
          <span class="cx-name" title=${this._intercomName}>${this._intercomName}</span>
          <span class="cx-status" style="--badge:${ke(i)}">
            <span class="cx-dot" aria-hidden="true"></span>
            <span>${this._compactStatus(i)}</span>
          </span>
        </div>
        <div class="cx-btns">
          ${r.showOpen&&e.lock?this._quickBtn("key-round",f(this._lang).open.slide,this._open,"q-open"):p}
          ${r.actions.map(c=>this._quickAction(c))}
        </div>
      </ha-card>
    `}_quickAction(e){let i=f(this._lang).action;switch(e){case"accept":return this._quickBtn("phone",i.accept,this._answer,"q-accept");case"reject":case"cancel":case"hangup":return this._quickBtn("phone-off",i.hangup,this._hangup,"q-reject");case"close":return this._quickBtn("x",i.close,this._clearEnded,"");default:return p}}_quickBtn(e,i,r,n){return l`
      <button class="q-btn ${n}" @click=${r} aria-label=${i}>
        <eg-icon name=${e}></eg-icon>
      </button>
    `}_compactStatus(e){let i=f(this._lang).compact;return e==="ringing"?`${i.call} \xB7 ${this._answerWindow().text}`:e==="active"?`${i.talk} \xB7 ${this._timerText()}`:e==="connecting"?i.connecting:e==="ended"?this._endedDuration?`${i.ended} \xB7 ${this._endedDuration}`:i.ended:e==="error"?i.error:""}_renderMicBanner(e){let i=f(this._lang).micBanner[e];return l`
      <div class="mic-banner" role="alert">
        <eg-icon name="mic-off"></eg-icon>
        <div class="mb-text">
          <span class="mb-title">${i.title}</span>
          <span class="mb-sub">${i.sub}</span>
        </div>
        ${i.cta?l`<button class="mb-btn" @click=${this._toggleMic}>${i.cta}</button>`:p}
      </div>
    `}_renderOpen(){return l`
      <eg-open-control
        .mode=${this._openAction}
        .status=${this._openStatus}
        .uiLang=${this._lang}
        ?disabled=${!this._active?.lock}
        @open=${this._open}
      ></eg-open-control>
    `}_circle(e,i,r,n=""){return l`
      <button class="circle ${n}" @click=${r} aria-label=${i}>
        <span class="ic"><eg-icon name=${e}></eg-icon></span>
        <small>${i}</small>
      </button>
    `}_renderActions(e){return l`<div class="actions">${e.actions.map(i=>this._renderAction(i))}</div>`}_renderAction(e){let i=f(this._lang).action;switch(e){case"accept":return this._circle("phone",i.accept,this._answer,"accept");case"reject":return this._circle("phone-off",i.reject,this._hangup,"reject");case"cancel":return this._circle("phone-off",i.cancel,this._hangup,"reject");case"connecting":return this._spinnerBtn(i.connecting);case"mic":return this._config.mic===!1?p:this._renderMic();case"sound":return this._audioBlocked?this._circle("volume-x",i.soundOff,this._unmute,"warn"):this._circle(this._muted?"volume-x":"volume-2",i.sound,this._toggleMute);case"hangup":return this._circle("phone-off",i.hangup,this._hangup,"reject");case"retry":return this._circle("refresh-cw",i.retry,this._retry,"retry");case"close":return this._circle("x",i.close,this._clearEnded);default:return p}}_spinnerBtn(e){return l`
      <div class="circle spinner-btn" role="status" aria-label=${e} aria-busy="true">
        <span class="ic"><eg-icon class="spin" name="loader-circle"></eg-icon></span>
        <small>${e}</small>
      </div>
    `}_renderMic(){let e=f(this._lang).action;if(this._micBlocked)return this._circle("mic-off",e.micNoAccess,this._toggleMic,"mic-blocked");let i=this._micActive?"mic":"mic-off",r=this._micActive?e.micOff:e.micOn;return l`<button class="circle" @click=${this._toggleMic} aria-label=${r}>
      <span class="ic"><eg-icon name=${i}></eg-icon></span><small>${e.mic}</small>
    </button>`}};y.styles=[M,x`
      :host {
        display: block;
        height: 100%;
        /* адаптив по собственной ширине карточки (телефон / планшет / десктоп / панель) */
        container-type: inline-size;
      }
      ha-card {
        height: 100%;
        box-sizing: border-box;
        background: var(--eg-card);
        border-radius: var(--eg-r-card);
      }
      .content {
        display: flex;
        flex-direction: column;
        gap: 20px;
        /* заполняем высоту карточки; вертикальный экран → верт. отступы вдвое больше
           горизонтальных (16), с учётом safe-area панели/телефона */
        min-height: 100%;
        padding: max(32px, env(safe-area-inset-top)) 16px max(32px, env(safe-area-inset-bottom));
        box-sizing: border-box;
      }
      /* Адаптивный масштаб контента: телефон = 1, на большом экране крупнее
         (настенная панель/десктоп — «читаемо с ~1м», UX §10). Наследуется в
         дочерние компоненты (open-control) через --eg-scale. */
      .content,
      ha-card.idle {
        --eg-scale: 1;
      }
      @container (min-width: 700px) {
        .content,
        ha-card.idle {
          --eg-scale: 1.35;
        }
      }
      @container (min-width: 1100px) {
        .content,
        ha-card.idle {
          --eg-scale: 1.7;
        }
      }
      @container (min-width: 1600px) {
        .content,
        ha-card.idle {
          --eg-scale: 2;
        }
      }
      /* шапка/статус/видео — сверху, фиксированной высоты */
      header,
      .statusrow,
      .stage {
        flex: none;
      }
      /* зона контролов заполняет остаток: слайдер по центру, кнопки — по нижней кромке */
      .controls {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 20px;
      }
      .controls .open-area {
        flex: 1;
        align-items: center;
      }
      .controls .actions {
        margin-top: auto;
      }
      /* ---- широкий контейнер (планшет / настенная панель / десктоп): 2 колонки.
         Порог 760px: видео + контролы РЯДОМ вертикально компактнее вертикального
         стека, поэтому на невысоких экранах ничего не переполняется (у стека
         video 16:9 + баннер + слайдер + кнопки не влезают по высоте). */
      @container (min-width: 760px) {
        .content {
          display: grid;
          /* Узкая колонка контролов фикс. ширины → видео (1fr) получает
             максимум ширины, а значит и высоты (оно всегда 16:9). Кнопки/
             слайдер — базового размера (.controls сбрасывает --eg-scale в 1):
             на десктопе (мышь, близко) укрупнённые touch-таргеты не нужны. */
          grid-template-columns: 1fr 320px;
          grid-template-areas:
            "header header"
            "status status"
            "stage controls";
          column-gap: 28px;
          row-gap: 20px;
          align-items: start;
          /* grid default align-content = stretch → строки растягивались (дыры);
             start = контент сверху, строка stage/controls по высоте видео */
          align-content: start;
          padding: 24px;
        }
        header {
          grid-area: header;
        }
        .statusrow {
          grid-area: status;
        }
        .stage {
          grid-area: stage;
          align-self: start;
        }
        /* Колонка контролов = высоте видео (align-self: stretch). Flex-поток
           (из базового .controls): баннер сверху, слайдер по центру свободного
           места, кнопки по нижней кромке — без наложения при любой высоте видео
           (в т.ч. на узком 760–900, где видео невысокое). */
        .controls {
          grid-area: controls;
          align-self: stretch;
          /* Базовый размер контролов на широком экране: --eg-scale укрупняет
             текст/оверлеи для читаемости, но кнопки/слайдер от него раздувались
             до ~2× («как для слепых» на десктопе). Здесь сбрасываем в 1. */
          --eg-scale: 1;
        }
      }
      /* ≥900px: видео уже выше стека контролов → абсолютное позиционирование,
         слайдер строго по ЦЕНТРУ видео, кнопки по нижней кромке, баннер сверху.
         На 760–900 остаётся flex-поток (выше) — иначе слайдер/кнопки налезали
         бы друг на друга на невысоком видео. */
      @container (min-width: 900px) {
        .controls {
          position: relative;
          display: block;
        }
        .controls .mic-banner {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
        }
        .controls .open-area {
          position: absolute;
          top: 50%;
          left: 0;
          right: 0;
          transform: translateY(-50%);
        }
        .controls .actions {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
        }
      }
      /* ---- шапка: имя + адрес + свернуть ---- */
      header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .hgroup {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
      }
      .name {
        font-size: calc(22px * var(--eg-scale, 1));
        font-weight: 700;
        line-height: 1.15;
        color: var(--eg-text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .addr {
        font-size: calc(13px * var(--eg-scale, 1));
        color: var(--eg-text-2);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .close {
        flex: none;
        width: calc(44px * var(--eg-scale, 1));
        height: calc(44px * var(--eg-scale, 1));
        border: none;
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        color: var(--eg-text-2);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .close eg-icon {
        --eg-icon-size: calc(20px * var(--eg-scale, 1));
      }
      /* ---- статус-строка: бейдж + таймер/countdown + окно ответа ---- */
      .statusrow {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .strow {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: calc(7px * var(--eg-scale, 1));
        padding: calc(5px * var(--eg-scale, 1)) calc(12px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        font-size: calc(13px * var(--eg-scale, 1));
        font-weight: 600;
        color: var(--badge, var(--eg-text-2));
        background: color-mix(in srgb, var(--badge, var(--eg-text-2)) 18%, transparent);
      }
      .badge .dot {
        width: calc(8px * var(--eg-scale, 1));
        height: calc(8px * var(--eg-scale, 1));
        border-radius: 50%;
        background: var(--badge, var(--eg-text-2));
      }
      .countdown {
        display: inline-flex;
        align-items: center;
        gap: calc(6px * var(--eg-scale, 1));
        font-size: calc(15px * var(--eg-scale, 1));
        color: var(--eg-text-2);
      }
      .countdown eg-icon {
        --eg-icon-size: calc(15px * var(--eg-scale, 1));
      }
      .timer {
        font-family: var(--eg-mono);
        font-size: calc(17px * var(--eg-scale, 1));
        font-weight: 600;
        color: var(--eg-text);
        font-variant-numeric: tabular-nums;
      }
      .timer.ended-dur {
        color: var(--eg-text-3);
        font-weight: 500;
      }
      .window {
        width: 100%;
        height: 4px;
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        overflow: hidden;
      }
      .window .fill {
        height: 100%;
        border-radius: var(--eg-r-full);
        background: var(--eg-warning);
        transition: width 1s linear;
      }
      /* ---- баннер «нет доступа к микрофону» ---- */
      .mic-banner {
        display: flex;
        align-items: center;
        gap: calc(12px * var(--eg-scale, 1));
        padding: calc(12px * var(--eg-scale, 1));
        border-radius: var(--eg-r-md);
        background: var(--eg-warning-bg);
      }
      .mic-banner > eg-icon {
        --eg-icon-size: calc(20px * var(--eg-scale, 1));
        color: var(--eg-warning);
      }
      .mb-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1;
        min-width: 0;
      }
      .mb-title {
        font-size: calc(13px * var(--eg-scale, 1));
        font-weight: 600;
        color: var(--eg-warning);
      }
      .mb-sub {
        font-size: calc(12px * var(--eg-scale, 1));
        color: var(--eg-text-2);
      }
      .mb-btn {
        flex: none;
        border: 1px solid var(--eg-warning);
        background: transparent;
        color: var(--eg-warning);
        font: inherit;
        font-size: calc(13px * var(--eg-scale, 1));
        font-weight: 600;
        border-radius: var(--eg-r-full);
        padding: calc(6px * var(--eg-scale, 1)) calc(14px * var(--eg-scale, 1));
        cursor: pointer;
      }
      /* ---- видео-стейдж ---- */
      .stage {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        border-radius: var(--eg-r-md);
        overflow: hidden;
        background: var(--eg-elevated);
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .spin {
          animation: none;
        }
      }
      /* ---- зона «Открыть» ---- */
      .open-area {
        display: flex;
        justify-content: center;
      }
      .open-area eg-open-control {
        width: 100%;
      }
      /* ---- ряд действий: круги top-align (как в макете), gap 28 ---- */
      .actions {
        display: flex;
        gap: calc(28px * var(--eg-scale, 1));
        justify-content: center;
        align-items: flex-start;
        flex-wrap: wrap;
      }
      .circle {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: calc(8px * var(--eg-scale, 1));
        border: none;
        background: none;
        cursor: pointer;
        color: var(--eg-text);
        font: inherit;
        padding: 0;
      }
      .circle .ic {
        width: calc(68px * var(--eg-scale, 1));
        height: calc(68px * var(--eg-scale, 1));
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--eg-elevated);
        color: var(--eg-text);
      }
      .circle .ic eg-icon {
        --eg-icon-size: calc(28px * var(--eg-scale, 1));
      }
      .circle small {
        font-size: calc(12px * var(--eg-scale, 1));
        font-weight: 500;
        color: var(--eg-text-2);
      }
      .circle[disabled] {
        cursor: not-allowed;
        opacity: 0.5;
      }
      /* Все кнопки ряда — единый стиль: круг 68, иконка 28, подпись fs12/fw500/text-2.
         Акцент действия — только ЦВЕТОМ круга (см. call-card-ux-production.md §6/§9). */
      .circle.accept .ic {
        background: var(--eg-success);
        color: var(--eg-on-fill);
      }
      .circle.reject .ic {
        background: var(--eg-error);
        color: var(--eg-on-fill);
      }
      .circle.retry .ic {
        background: var(--eg-primary);
        color: var(--eg-on-fill);
      }
      /* audio_blocked: «Звук выкл.» — warning-иконка на elevated */
      .circle.warn .ic {
        color: var(--eg-warning);
      }
      .circle.warn small {
        color: var(--eg-warning);
      }
      /* микрофон недоступен: красный индикатор «Нет доступа» (iUNo1) */
      .circle.mic-blocked .ic {
        background: var(--eg-error-bg);
        color: var(--eg-error);
      }
      .circle.mic-blocked small {
        color: var(--eg-error);
      }
      /* «Соединяем…» — неинтерактивно, приглушённый крутящийся loader */
      .spinner-btn {
        cursor: default;
      }
      .spinner-btn small {
        color: var(--eg-text-3);
      }
      .spinner-btn .ic eg-icon.spin {
        color: var(--eg-text-2);
        animation: spin 0.9s linear infinite;
      }
      /* ---- idle-заглушка (узел aSs3Z) ---- */
      ha-card.idle {
        height: 100%;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 18px;
      }
      .idle-box {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: calc(18px * var(--eg-scale, 1));
        text-align: center;
      }
      .idle-ico {
        width: calc(76px * var(--eg-scale, 1));
        height: calc(76px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .idle-ico eg-icon {
        --eg-icon-size: calc(36px * var(--eg-scale, 1));
        color: var(--eg-text-3);
      }
      .idle-title {
        font-size: calc(22px * var(--eg-scale, 1));
        font-weight: 700;
        color: var(--eg-text);
      }
      .idle-sub {
        font-size: calc(15px * var(--eg-scale, 1));
        color: var(--eg-text-2);
        max-width: 40ch;
      }
      .idle-chips {
        display: flex;
        flex-wrap: wrap;
        gap: calc(10px * var(--eg-scale, 1));
        justify-content: center;
        padding-top: calc(6px * var(--eg-scale, 1));
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: calc(7px * var(--eg-scale, 1));
        padding: calc(9px * var(--eg-scale, 1)) calc(16px * var(--eg-scale, 1));
        border-radius: var(--eg-r-full);
        background: var(--eg-elevated);
        color: var(--eg-text-2);
        font-size: calc(14px * var(--eg-scale, 1));
        font-weight: 500;
      }
      .chip eg-icon {
        --eg-icon-size: calc(16px * var(--eg-scale, 1));
        color: var(--eg-text-2);
      }
      /* ---- компактная строка (layout: compact) — узел aSs3Z ---- */
      ha-card.compact {
        height: auto;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        box-sizing: border-box;
      }
      .cx-thumb {
        position: relative;
        width: 80px;
        height: 60px;
        flex: none;
        border-radius: 10px;
        overflow: hidden;
        background: #20262b;
      }
      .cx-thumb eg-call-video {
        position: absolute;
        inset: 0;
      }
      .cx-live {
        position: absolute;
        top: 6px;
        left: 6px;
        padding: 2px 6px;
        border-radius: var(--eg-r-full);
        background: rgba(211, 47, 47, 0.88);
        color: #fff;
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 0.04em;
      }
      .cx-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .cx-name {
        font-size: 15px;
        font-weight: 700;
        color: var(--eg-text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .cx-status {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 500;
        color: var(--badge, var(--eg-text-2));
      }
      .cx-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--badge, var(--eg-text-2));
        flex: none;
      }
      .cx-btns {
        display: flex;
        gap: 8px;
        flex: none;
      }
      .q-btn {
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--eg-elevated);
        color: var(--eg-text);
      }
      .q-btn eg-icon {
        --eg-icon-size: 20px;
      }
      .q-btn.q-open {
        background: var(--eg-primary);
        color: var(--eg-on-fill);
      }
      .q-btn.q-accept {
        background: var(--eg-success);
        color: var(--eg-on-fill);
      }
      .q-btn.q-reject {
        background: var(--eg-error);
        color: var(--eg-on-fill);
      }
    `],d([h({attribute:!1})],y.prototype,"hass",2),d([m()],y.prototype,"_config",2),d([m()],y.prototype,"_muted",2),d([m()],y.prototype,"_audioBlocked",2),d([m()],y.prototype,"_micActive",2),d([m()],y.prototype,"_micPerm",2),d([m()],y.prototype,"_openStatus",2),d([m()],y.prototype,"_now",2),d([m()],y.prototype,"_ringingSince",2),d([m()],y.prototype,"_errDismissed",2),d([m()],y.prototype,"_endedEntity",2),d([m()],y.prototype,"_endedDuration",2),y=d([k("eg-intercom-call-card")],y);window.customCards=window.customCards||[];window.customCards.push({type:"eg-intercom-call-card",name:"EG Intercom \u2014 Call screen / \u042D\u0413 \u0414\u043E\u043C\u043E\u0444\u043E\u043D \u2014 \u042D\u043A\u0440\u0430\u043D \u0432\u044B\u0437\u043E\u0432\u0430",description:"Doorbell incoming call & talk: video+audio, open door, accept/hang up, mic \u2014 one card for all intercoms. \u0412\u0445\u043E\u0434\u044F\u0449\u0438\u0439 \u0432\u044B\u0437\u043E\u0432 \u0438 \u0440\u0430\u0437\u0433\u043E\u0432\u043E\u0440 \u0441 \u0434\u043E\u043C\u043E\u0444\u043E\u043D\u043E\u043C: \u0432\u0438\u0434\u0435\u043E+\u0437\u0432\u0443\u043A, \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C, \u043F\u0440\u0438\u043D\u044F\u0442\u044C/\u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C, \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D.",preview:!1});export{y as EgIntercomCallCard};
