/* eg-intercom-call-card — собранный бандл. Источник: frontend/src/. Не редактировать вручную. */
var Nt=Object.defineProperty;var Ut=Object.getOwnPropertyDescriptor;var d=(n,t,e,i)=>{for(var r=i>1?void 0:i?Ut(t,e):t,s=n.length-1,o;s>=0;s--)(o=n[s])&&(r=(i?o(t,e,r):o(r))||r);return i&&r&&Nt(t,e,r),r};var Z=globalThis,ee=Z.ShadowRoot&&(Z.ShadyCSS===void 0||Z.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,_e=Symbol(),Ue=new WeakMap,I=class{constructor(t,e,i){if(this._$cssResult$=!0,i!==_e)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(ee&&t===void 0){let i=e!==void 0&&e.length===1;i&&(t=Ue.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&Ue.set(e,t))}return t}toString(){return this.cssText}},ze=n=>new I(typeof n=="string"?n:n+"",void 0,_e),x=(n,...t)=>{let e=n.length===1?n[0]:t.reduce((i,r,s)=>i+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(r)+n[s+1],n[0]);return new I(e,n,_e)},Ve=(n,t)=>{if(ee)n.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let i=document.createElement("style"),r=Z.litNonce;r!==void 0&&i.setAttribute("nonce",r),i.textContent=e.cssText,n.appendChild(i)}},ve=ee?n=>n:n=>n instanceof CSSStyleSheet?(t=>{let e="";for(let i of t.cssRules)e+=i.cssText;return ze(e)})(n):n;var{is:zt,defineProperty:Vt,getOwnPropertyDescriptor:jt,getOwnPropertyNames:It,getOwnPropertySymbols:Bt,getPrototypeOf:qt}=Object,te=globalThis,je=te.trustedTypes,Ft=je?je.emptyScript:"",Wt=te.reactiveElementPolyfillSupport,B=(n,t)=>n,q={toAttribute(n,t){switch(t){case Boolean:n=n?Ft:null;break;case Object:case Array:n=n==null?n:JSON.stringify(n)}return n},fromAttribute(n,t){let e=n;switch(t){case Boolean:e=n!==null;break;case Number:e=n===null?null:Number(n);break;case Object:case Array:try{e=JSON.parse(n)}catch{e=null}}return e}},ie=(n,t)=>!zt(n,t),Ie={attribute:!0,type:String,converter:q,reflect:!1,useDefault:!1,hasChanged:ie};Symbol.metadata??=Symbol("metadata"),te.litPropertyMetadata??=new WeakMap;var E=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=Ie){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let i=Symbol(),r=this.getPropertyDescriptor(t,i,e);r!==void 0&&Vt(this.prototype,t,r)}}static getPropertyDescriptor(t,e,i){let{get:r,set:s}=jt(this.prototype,t)??{get(){return this[e]},set(o){this[e]=o}};return{get:r,set(o){let a=r?.call(this);s?.call(this,o),this.requestUpdate(t,a,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??Ie}static _$Ei(){if(this.hasOwnProperty(B("elementProperties")))return;let t=qt(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(B("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(B("properties"))){let e=this.properties,i=[...It(e),...Bt(e)];for(let r of i)this.createProperty(r,e[r])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[i,r]of e)this.elementProperties.set(i,r)}this._$Eh=new Map;for(let[e,i]of this.elementProperties){let r=this._$Eu(e,i);r!==void 0&&this._$Eh.set(r,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let i=new Set(t.flat(1/0).reverse());for(let r of i)e.unshift(ve(r))}else t!==void 0&&e.push(ve(t));return e}static _$Eu(t,e){let i=e.attribute;return i===!1?void 0:typeof i=="string"?i:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let i of e.keys())this.hasOwnProperty(i)&&(t.set(i,this[i]),delete this[i]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Ve(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$ET(t,e){let i=this.constructor.elementProperties.get(t),r=this.constructor._$Eu(t,i);if(r!==void 0&&i.reflect===!0){let s=(i.converter?.toAttribute!==void 0?i.converter:q).toAttribute(e,i.type);this._$Em=t,s==null?this.removeAttribute(r):this.setAttribute(r,s),this._$Em=null}}_$AK(t,e){let i=this.constructor,r=i._$Eh.get(t);if(r!==void 0&&this._$Em!==r){let s=i.getPropertyOptions(r),o=typeof s.converter=="function"?{fromAttribute:s.converter}:s.converter?.fromAttribute!==void 0?s.converter:q;this._$Em=r;let a=o.fromAttribute(e,s.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(t,e,i,r=!1,s){if(t!==void 0){let o=this.constructor;if(r===!1&&(s=this[t]),i??=o.getPropertyOptions(t),!((i.hasChanged??ie)(s,e)||i.useDefault&&i.reflect&&s===this._$Ej?.get(t)&&!this.hasAttribute(o._$Eu(t,i))))return;this.C(t,e,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:i,reflect:r,wrapped:s},o){i&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,o??e??this[t]),s!==!0||o!==void 0)||(this._$AL.has(t)||(this.hasUpdated||i||(e=void 0),this._$AL.set(t,e)),r===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[r,s]of this._$Ep)this[r]=s;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[r,s]of i){let{wrapped:o}=s,a=this[r];o!==!0||this._$AL.has(r)||a===void 0||this.C(r,void 0,s,a)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(e)):this._$EM()}catch(i){throw t=!1,this._$EM(),i}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};E.elementStyles=[],E.shadowRootOptions={mode:"open"},E[B("elementProperties")]=new Map,E[B("finalized")]=new Map,Wt?.({ReactiveElement:E}),(te.reactiveElementVersions??=[]).push("2.1.2");var Se=globalThis,Be=n=>n,ne=Se.trustedTypes,qe=ne?ne.createPolicy("lit-html",{createHTML:n=>n}):void 0,Xe="$lit$",P=`lit$${Math.random().toFixed(9).slice(2)}$`,Je="?"+P,Gt=`<${Je}>`,O=document,W=()=>O.createComment(""),G=n=>n===null||typeof n!="object"&&typeof n!="function",Ae=Array.isArray,Kt=n=>Ae(n)||typeof n?.[Symbol.iterator]=="function",be=`[ 	
\f\r]`,F=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Fe=/-->/g,We=/>/g,L=RegExp(`>|${be}(?:([^\\s"'>=/]+)(${be}*=${be}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Ge=/'/g,Ke=/"/g,Qe=/^(?:script|style|textarea|title)$/i,Ee=n=>(t,...e)=>({_$litType$:n,strings:t,values:e}),l=Ee(1),qi=Ee(2),Fi=Ee(3),R=Symbol.for("lit-noChange"),p=Symbol.for("lit-nothing"),Ye=new WeakMap,H=O.createTreeWalker(O,129);function Ze(n,t){if(!Ae(n)||!n.hasOwnProperty("raw"))throw Error("invalid template strings array");return qe!==void 0?qe.createHTML(t):t}var Yt=(n,t)=>{let e=n.length-1,i=[],r,s=t===2?"<svg>":t===3?"<math>":"",o=F;for(let a=0;a<e;a++){let c=n[a],h,f,u=-1,v=0;for(;v<c.length&&(o.lastIndex=v,f=o.exec(c),f!==null);)v=o.lastIndex,o===F?f[1]==="!--"?o=Fe:f[1]!==void 0?o=We:f[2]!==void 0?(Qe.test(f[2])&&(r=RegExp("</"+f[2],"g")),o=L):f[3]!==void 0&&(o=L):o===L?f[0]===">"?(o=r??F,u=-1):f[1]===void 0?u=-2:(u=o.lastIndex-f[2].length,h=f[1],o=f[3]===void 0?L:f[3]==='"'?Ke:Ge):o===Ke||o===Ge?o=L:o===Fe||o===We?o=F:(o=L,r=void 0);let w=o===L&&n[a+1].startsWith("/>")?" ":"";s+=o===F?c+Gt:u>=0?(i.push(h),c.slice(0,u)+Xe+c.slice(u)+P+w):c+P+(u===-2?a:w)}return[Ze(n,s+(n[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),i]},K=class n{constructor({strings:t,_$litType$:e},i){let r;this.parts=[];let s=0,o=0,a=t.length-1,c=this.parts,[h,f]=Yt(t,e);if(this.el=n.createElement(h,i),H.currentNode=this.el.content,e===2||e===3){let u=this.el.content.firstChild;u.replaceWith(...u.childNodes)}for(;(r=H.nextNode())!==null&&c.length<a;){if(r.nodeType===1){if(r.hasAttributes())for(let u of r.getAttributeNames())if(u.endsWith(Xe)){let v=f[o++],w=r.getAttribute(u).split(P),T=/([.?@])?(.*)/.exec(v);c.push({type:1,index:s,name:T[2],strings:w,ctor:T[1]==="."?xe:T[1]==="?"?we:T[1]==="@"?ke:z}),r.removeAttribute(u)}else u.startsWith(P)&&(c.push({type:6,index:s}),r.removeAttribute(u));if(Qe.test(r.tagName)){let u=r.textContent.split(P),v=u.length-1;if(v>0){r.textContent=ne?ne.emptyScript:"";for(let w=0;w<v;w++)r.append(u[w],W()),H.nextNode(),c.push({type:2,index:++s});r.append(u[v],W())}}}else if(r.nodeType===8)if(r.data===Je)c.push({type:2,index:s});else{let u=-1;for(;(u=r.data.indexOf(P,u+1))!==-1;)c.push({type:7,index:s}),u+=P.length-1}s++}}static createElement(t,e){let i=O.createElement("template");return i.innerHTML=t,i}};function U(n,t,e=n,i){if(t===R)return t;let r=i!==void 0?e._$Co?.[i]:e._$Cl,s=G(t)?void 0:t._$litDirective$;return r?.constructor!==s&&(r?._$AO?.(!1),s===void 0?r=void 0:(r=new s(n),r._$AT(n,e,i)),i!==void 0?(e._$Co??=[])[i]=r:e._$Cl=r),r!==void 0&&(t=U(n,r._$AS(n,t.values),r,i)),t}var ye=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:i}=this._$AD,r=(t?.creationScope??O).importNode(e,!0);H.currentNode=r;let s=H.nextNode(),o=0,a=0,c=i[0];for(;c!==void 0;){if(o===c.index){let h;c.type===2?h=new Y(s,s.nextSibling,this,t):c.type===1?h=new c.ctor(s,c.name,c.strings,this,t):c.type===6&&(h=new $e(s,this,t)),this._$AV.push(h),c=i[++a]}o!==c?.index&&(s=H.nextNode(),o++)}return H.currentNode=O,r}p(t){let e=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}},Y=class n{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,i,r){this.type=2,this._$AH=p,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=U(this,t,e),G(t)?t===p||t==null||t===""?(this._$AH!==p&&this._$AR(),this._$AH=p):t!==this._$AH&&t!==R&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):Kt(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==p&&G(this._$AH)?this._$AA.nextSibling.data=t:this.T(O.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:i}=t,r=typeof i=="number"?this._$AC(t):(i.el===void 0&&(i.el=K.createElement(Ze(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===r)this._$AH.p(e);else{let s=new ye(r,this),o=s.u(this.options);s.p(e),this.T(o),this._$AH=s}}_$AC(t){let e=Ye.get(t.strings);return e===void 0&&Ye.set(t.strings,e=new K(t)),e}k(t){Ae(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,i,r=0;for(let s of t)r===e.length?e.push(i=new n(this.O(W()),this.O(W()),this,this.options)):i=e[r],i._$AI(s),r++;r<e.length&&(this._$AR(i&&i._$AB.nextSibling,r),e.length=r)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let i=Be(t).nextSibling;Be(t).remove(),t=i}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},z=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,i,r,s){this.type=1,this._$AH=p,this._$AN=void 0,this.element=t,this.name=e,this._$AM=r,this.options=s,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=p}_$AI(t,e=this,i,r){let s=this.strings,o=!1;if(s===void 0)t=U(this,t,e,0),o=!G(t)||t!==this._$AH&&t!==R,o&&(this._$AH=t);else{let a=t,c,h;for(t=s[0],c=0;c<s.length-1;c++)h=U(this,a[i+c],e,c),h===R&&(h=this._$AH[c]),o||=!G(h)||h!==this._$AH[c],h===p?t=p:t!==p&&(t+=(h??"")+s[c+1]),this._$AH[c]=h}o&&!r&&this.j(t)}j(t){t===p?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},xe=class extends z{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===p?void 0:t}},we=class extends z{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==p)}},ke=class extends z{constructor(t,e,i,r,s){super(t,e,i,r,s),this.type=5}_$AI(t,e=this){if((t=U(this,t,e,0)??p)===R)return;let i=this._$AH,r=t===p&&i!==p||t.capture!==i.capture||t.once!==i.once||t.passive!==i.passive,s=t!==p&&(i===p||r);r&&this.element.removeEventListener(this.name,this,i),s&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},$e=class{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){U(this,t)}};var Xt=Se.litHtmlPolyfillSupport;Xt?.(K,Y),(Se.litHtmlVersions??=[]).push("3.3.3");var et=(n,t,e)=>{let i=e?.renderBefore??t,r=i._$litPart$;if(r===void 0){let s=e?.renderBefore??null;i._$litPart$=r=new Y(t.insertBefore(W(),s),s,void 0,e??{})}return r._$AI(n),r};var Re=globalThis,b=class extends E{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=et(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return R}};b._$litElement$=!0,b.finalized=!0,Re.litElementHydrateSupport?.({LitElement:b});var Jt=Re.litElementPolyfillSupport;Jt?.({LitElement:b});(Re.litElementVersions??=[]).push("4.2.2");var $=n=>(t,e)=>{e!==void 0?e.addInitializer(()=>{customElements.define(n,t)}):customElements.define(n,t)};var Qt={attribute:!0,type:String,converter:q,reflect:!1,hasChanged:ie},Zt=(n=Qt,t,e)=>{let{kind:i,metadata:r}=e,s=globalThis.litPropertyMetadata.get(r);if(s===void 0&&globalThis.litPropertyMetadata.set(r,s=new Map),i==="setter"&&((n=Object.create(n)).wrapped=!0),s.set(e.name,n),i==="accessor"){let{name:o}=e;return{set(a){let c=t.get.call(this);t.set.call(this,a),this.requestUpdate(o,c,n,!0,a)},init(a){return a!==void 0&&this.C(o,void 0,n,a),a}}}if(i==="setter"){let{name:o}=e;return function(a){let c=this[o];t.call(this,a),this.requestUpdate(o,c,n,!0,a)}}throw Error("Unsupported decorator location: "+i)};function m(n){return(t,e)=>typeof e=="object"?Zt(n,t,e):((i,r,s)=>{let o=r.hasOwnProperty(s);return r.constructor.createProperty(s,i),o?Object.getOwnPropertyDescriptor(r,s):void 0})(n,t,e)}function g(n){return m({...n,state:!0,attribute:!1})}var tt={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},oe=n=>(...t)=>({_$litDirective$:n,values:t}),se=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,e,i){this._$Ct=t,this._$AM=e,this._$Ci=i}_$AS(t,e){return this.update(t,e)}update(t,e){return this.render(...e)}};var D=class extends se{constructor(t){if(super(t),this.it=p,t.type!==tt.CHILD)throw Error(this.constructor.directiveName+"() can only be used in child bindings")}render(t){if(t===p||t==null)return this._t=void 0,this.it=t;if(t===R)return t;if(typeof t!="string")throw Error(this.constructor.directiveName+"() called with a non-string value");if(t===this.it)return this._t;this.it=t;let e=[t];return e.raw=e,this._t={_$litType$:this.constructor.resultType,strings:e,values:[]}}};D.directiveName="unsafeHTML",D.resultType=1;var On=oe(D);var X=class extends D{};X.directiveName="unsafeSVG",X.resultType=2;var it=oe(X);var ei={"key-round":'<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',lock:'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',"lock-open":'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',phone:'<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',"phone-off":'<path d="M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272"/><path d="M22 2 2 22"/><path d="M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473"/>',mic:'<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',"mic-off":'<path d="M12 19v3"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M16.95 16.95A7 7 0 0 1 5 12v-2"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="m2 2 20 20"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>',"volume-2":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',"volume-x":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',timer:'<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',"refresh-cw":'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',"door-open":'<path d="M11 20H2"/><path d="M11 4.562v16.157a1 1 0 0 0 1.242.97L19 20V5.562a2 2 0 0 0-1.515-1.94l-4-1A2 2 0 0 0 11 4.561z"/><path d="M11 4H8a2 2 0 0 0-2 2v14"/><path d="M14 12h.01"/><path d="M22 20h-3"/>',"video-off":'<path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/>',"wifi-off":'<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',"circle-check":'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',"chevron-right":'<path d="m9 18 6-6-6-6"/>',"bell-ring":'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M22 8c0-2.3-.8-4.3-2-6"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/>',"loader-circle":'<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',"door-closed":'<path d="M10 12h.01"/><path d="M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14"/><path d="M2 20h20"/>'},V=class extends b{constructor(){super(...arguments);this.name=""}render(){let e=ei[this.name]??"";return l`<svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >${it(e)}</svg>`}};V.styles=x`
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
  `,d([m()],V.prototype,"name",2),V=d([$("eg-icon")],V);function ae(n){return(n?.locale?.language??n?.language??"").toLowerCase().startsWith("en")?"en":"ru"}var nt={status:{ringing:"\u0412\u0445\u043E\u0434\u044F\u0449\u0438\u0439 \u0432\u044B\u0437\u043E\u0432",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435\u2026",active:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",ended:"\u0412\u044B\u0437\u043E\u0432 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D",error:"\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u0430"},compact:{call:"\u0412\u044B\u0437\u043E\u0432",talk:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435\u2026",ended:"\u0417\u0430\u0432\u0435\u0440\u0448\u0451\u043D",error:"\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u0430"},nameFallback:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D",minimize:"\u0421\u0432\u0435\u0440\u043D\u0443\u0442\u044C",idle:{title:"\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u044B\u0437\u043E\u0432\u0430",sub:"\u0412\u0438\u0434\u0435\u043E \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u043F\u0440\u0438 \u0437\u0432\u043E\u043D\u043A\u0435 \u0432 \u0434\u043E\u043C\u043E\u0444\u043E\u043D"},action:{accept:"\u041F\u0440\u0438\u043D\u044F\u0442\u044C",reject:"\u041E\u0442\u043A\u043B\u043E\u043D\u0438\u0442\u044C",cancel:"\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u044F\u0435\u043C\u2026",hangup:"\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C",retry:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",close:"\u0417\u0430\u043A\u0440\u044B\u0442\u044C",sound:"\u0417\u0432\u0443\u043A",soundOff:"\u0417\u0432\u0443\u043A \u0432\u044B\u043A\u043B.",mic:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",micNoAccess:"\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430",micOn:"\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",micOff:"\u0412\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D"},micBanner:{no_https:{title:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D",sub:"\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 Home Assistant \u043F\u043E HTTPS, \u0447\u0442\u043E\u0431\u044B \u0433\u043E\u0432\u043E\u0440\u0438\u0442\u044C \u0432 \u0434\u043E\u043C\u043E\u0444\u043E\u043D."},denied:{title:"\u0414\u043E\u0441\u0442\u0443\u043F \u043A \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D\u0443 \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D",sub:"\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u0435 \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u0434\u043B\u044F \u044D\u0442\u043E\u0433\u043E \u0441\u0430\u0439\u0442\u0430 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430.",cta:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C"},prompt:{title:"\u041D\u0443\u0436\u0435\u043D \u0434\u043E\u0441\u0442\u0443\u043F \u043A \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D\u0443",sub:"\u041D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C\xBB, \u0447\u0442\u043E\u0431\u044B \u0432\u0430\u0441 \u0431\u044B\u043B\u043E \u0441\u043B\u044B\u0448\u043D\u043E.",cta:"\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C"}},stage:{cameraOff:{title:"\u0412\u0438\u0434\u0435\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E",sub:"\u0410\u0443\u0434\u0438\u043E\u0432\u044B\u0437\u043E\u0432 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u0442\u0441\u044F"},connectionLost:{title:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435 \u043F\u0440\u0435\u0440\u0432\u0430\u043D\u043E",sub:"\u041F\u0440\u043E\u0431\u0443\u0435\u043C \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C\u2026"},soundOffChip:"\u0417\u0432\u0443\u043A \u0432\u044B\u043A\u043B.",unmuteAria:"\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0437\u0432\u0443\u043A",unmuteCta:"\u041D\u0430\u0436\u043C\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0432\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0437\u0432\u0443\u043A"},video:{noVideo:"\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u0438\u0434\u0435\u043E",cameraUnavailable:"\u041A\u0430\u043C\u0435\u0440\u0430 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430",loading:"\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0432\u0438\u0434\u0435\u043E\u2026",playerUnavailable:"\u0412\u0438\u0434\u0435\u043E\u043F\u043B\u0435\u0435\u0440 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u2014 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 HA \u0438\u043B\u0438 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0435 advanced-camera-card"},open:{labelDefault:"\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C",opened:"\u041E\u0442\u043A\u0440\u044B\u0442\u043E",opening:"\u041E\u0442\u043A\u0440\u044B\u0432\u0430\u044E\u2026",slide:"\u041E\u0442\u043A\u0440\u044B\u0442\u044C",hold:"\u0423\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0439\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C",captionOpened:"\u0414\u0432\u0435\u0440\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u0430",captionError:"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u044C \xB7 \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",captionSlideHint:"\u0421\u0434\u0432\u0438\u043D\u044C\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C",holdAriaSuffix:"\u2014 \u0443\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0439\u0442\u0435"}},ti={status:{ringing:"Incoming call",connecting:"Connecting\u2026",active:"In call",ended:"Call ended",error:"Call error"},compact:{call:"Call",talk:"In call",connecting:"Connecting\u2026",ended:"Ended",error:"Call error"},nameFallback:"Intercom",minimize:"Minimize",idle:{title:"No active call",sub:"Video appears when someone calls"},action:{accept:"Answer",reject:"Decline",cancel:"Cancel",connecting:"Connecting\u2026",hangup:"Hang up",retry:"Retry",close:"Close",sound:"Sound",soundOff:"Sound off",mic:"Mic",micNoAccess:"No access",micOn:"Turn microphone on",micOff:"Turn microphone off"},micBanner:{no_https:{title:"Microphone unavailable",sub:"Open Home Assistant over HTTPS to talk to the intercom."},denied:{title:"Microphone blocked",sub:"Allow the microphone for this site in your browser settings.",cta:"Retry"},prompt:{title:"Microphone access needed",sub:"Tap \u201CAllow\u201D so you can be heard.",cta:"Allow"}},stage:{cameraOff:{title:"Video unavailable",sub:"Audio call continues"},connectionLost:{title:"Connection lost",sub:"Trying to reconnect\u2026"},soundOffChip:"Sound off",unmuteAria:"Turn sound on",unmuteCta:"Tap to turn on sound"},video:{noVideo:"No active video",cameraUnavailable:"Camera unavailable",loading:"Loading video\u2026",playerUnavailable:"Video player unavailable \u2014 update HA or install advanced-camera-card"},open:{labelDefault:"Open door",opened:"Opened",opening:"Opening\u2026",slide:"Open",hold:"Hold to open",captionOpened:"Door opened",captionError:"Couldn\u2019t open \xB7 Retry",captionSlideHint:"Slide to open the door",holdAriaSuffix:"\u2014 hold"}},ii={ru:nt,en:ti};function _(n){return ii[n]??nt}var ni={ru:{title:"\u0421\u043E\u0431\u044B\u0442\u0438\u044F",event:{call_accepted:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D: \u043F\u0440\u0438\u043D\u044F\u0442 \u0437\u0432\u043E\u043D\u043E\u043A",call_missed:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D: \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D \u0437\u0432\u043E\u043D\u043E\u043A"},empty:"\u0421\u043E\u0431\u044B\u0442\u0438\u0439 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442",unavailable:"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0438\u0441\u0442\u043E\u0440\u0438\u044E",retry:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",refresh:"\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C",more:"\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0435\u0449\u0451",loading:"\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0438\u0441\u0442\u043E\u0440\u0438\u0438\u2026",devices:"\u0423\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430",allDevices:"\u0412\u0441\u0435 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430"},en:{title:"Events",event:{call_accepted:"Intercom: answered call",call_missed:"Intercom: missed call"},empty:"No events yet",unavailable:"Unable to load history",retry:"Retry",refresh:"Refresh",more:"Show more",loading:"Loading history\u2026",devices:"Devices",allDevices:"All devices"}};function Ce(n){return typeof n=="object"&&n!==null&&!Array.isArray(n)}function ri(n){return n==="call_accepted"||n==="call_missed"}function si(n){let t=Ce(n)?n:{},e=typeof t.entity_id=="string"?t.entity_id:"",i=typeof t.source_name=="string"?t.source_name:"",s=(Array.isArray(t.events)?t.events:[]).flatMap(o=>{if(!Ce(o)||typeof o.event_id!="string"||o.event_id.length===0||!ri(o.event_type)||typeof o.occurred_at!="number"||!Number.isFinite(o.occurred_at))return[];let a=typeof o.place_id=="string"?o.place_id:"",c=typeof o.source_id=="string"?o.source_id:"",h=typeof o.source_name=="string"&&o.source_name?o.source_name:i;return[{event_id:o.event_id,event_type:o.event_type,occurred_at:o.occurred_at,feed_id:e,feed_name:i,source_key:a&&c?`${e}:${a}:${c}`:e,source_name:h}]});return{entity_id:e,source_name:i,events:s,page:Number.isInteger(t.page)&&Number(t.page)>=0?Number(t.page):0,last:t.last===!0}}async function rt(n,t,e){let i=await n.callWS({type:"elektronny_gorod/history",entity_id:t,page:e}),r=si(i);if(r.entity_id!==t)throw new Error("History response entity does not match the request");return r}function ce(n,t){let e=new Map;for(let i of[...n,...t])e.set(`${i.feed_id}:${i.event_id}`,i);return[...e.values()].sort((i,r)=>r.occurred_at-i.occurred_at)}function st(n,t,e){let i=new Set(e);return ce(n.filter(r=>!i.has(r.feed_id)),t)}function Te(n,t=!1){let e=new Map;for(let i of n){let r=i.source_name||i.feed_name,s=t&&i.feed_name&&i.feed_name!==r?`${r} \xB7 ${i.feed_name}`:r;i.source_key&&s&&e.set(i.source_key,{key:i.source_key,label:s})}return[...e.values()].sort((i,r)=>i.label.localeCompare(r.label,"ru"))}function ot(n,t){return t?n.filter(e=>e.source_key===t):[...n]}function at(n,t,e){return n.flatMap(i=>{if(e)return[{entityId:i,page:0}];let r=t.get(i);return r?.last?[]:[{entityId:i,page:r?r.page+1:0}]})}function ct(n,t,e){let i=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:e}),r=new Intl.DateTimeFormat(t==="en"?"en-US":"ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:e}),s=new Map;for(let o of[...n].sort((a,c)=>c.occurred_at-a.occurred_at)){let a=new Date(o.occurred_at*1e3),c=i.format(a),h=s.get(c)??{key:c,label:r.format(a),events:[]};h.events.push(o),s.set(c,h)}return[...s.values()]}function lt(n,t,e){return new Intl.DateTimeFormat(t==="en"?"en-US":"ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:e}).format(new Date(n*1e3))}function dt(n){if(!Ce(n))throw new Error("eg-event-history-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'entity' \u0438\u043B\u0438 'entities'");let t=[...typeof n.entity=="string"&&n.entity?[n.entity]:[],...Array.isArray(n.entities)?n.entities:[]],e=[...new Set(t)];if(!e.length)throw new Error("eg-event-history-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'entity' \u0438\u043B\u0438 'entities'");if(e.some(i=>typeof i!="string"||!i.startsWith("event.")))throw new Error("eg-event-history-card: \u0432\u0441\u0435 'entity' \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C event-\u0441\u0443\u0449\u043D\u043E\u0441\u0442\u044F\u043C\u0438");return{entities:e,...typeof n.title=="string"&&n.title?{title:n.title}:{}}}function le(n){return ni[n]}var M=x`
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
`,oi={idle:"var(--eg-text-2)",ringing:"var(--eg-warning)",connecting:"var(--eg-primary)",active:"var(--eg-success)",ended:"var(--eg-text-2)",error:"var(--eg-error)"};function Pe(n){return oi[n]??"var(--eg-text-2)"}var pt=[M,x`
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
  `];var S=class extends b{constructor(){super(...arguments);this._events=[];this._selectedSource="";this._loading=!1;this._loaded=!1;this._error="";this._loadedEntitiesKey="";this._feedStates=new Map;this._refresh=()=>{this._loading||this._loadPages(!0)};this._more=()=>{!this._loading&&!this._allLast&&this._loadPages(!1)}}setConfig(e){this._config=dt(e)}getCardSize(){return 5}static getStubConfig(){return{entities:["event.account_123456_place_7890_event_history"]}}updated(e){if(!e.has("hass")&&!e.has("_config"))return;let i=this._config?.entities,r=i?.join("\0")??"";!this.hass||!i?.length||r===this._loadedEntitiesKey||(this._loadedEntitiesKey=r,this._events=[],this._selectedSource="",this._feedStates=new Map,this._loaded=!1,this._loadPages(!0))}get _lang(){return ae(this.hass)}get _allLast(){let e=this._config?.entities??[];return e.length>0&&e.every(i=>this._feedStates.get(i)?.last===!0)}async _loadPages(e){let i=this.hass,r=this._config?.entities;if(!i||!r?.length)return;let s=r.join("\0"),o=at(r,this._feedStates,e);if(o.length){this._loading=!0,this._error="";try{let a=await Promise.allSettled(o.map(({entityId:v,page:w})=>rt(i,v,w)));if(this._loadedEntitiesKey!==s)return;let c=[],h=!1,f=!1,u=[];if(a.forEach((v,w)=>{if(v.status==="rejected"){h=!0;return}f=!0,c=ce(c,v.value.events);let T=o[w]?.entityId;T&&(u.push(T),this._feedStates.set(T,{page:v.value.page,last:v.value.last}))}),f){this._events=e?st(this._events,c,u):ce(this._events,c);let v=Te(this._events,r.length>1);this._selectedSource&&!v.some(w=>w.key===this._selectedSource)&&(this._selectedSource="")}h&&(this._error=le(this._lang).unavailable),this._loaded=!0}catch{this._loadedEntitiesKey===s&&(this._error=le(this._lang).unavailable)}finally{this._loadedEntitiesKey===s&&(this._loading=!1,this._loaded=!0)}}}render(){let e=le(this._lang),i=Te(this._events,(this._config?.entities.length??0)>1),r=ot(this._events,this._selectedSource),s=ct(r,this._lang);return l`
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
          ${this._renderBody(s,e,i)}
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
      </div>`:e.length?l`${e.map(s=>l`
      <section aria-labelledby="day-${s.key}">
        <h3 id="day-${s.key}">${s.label}</h3>
        <ul class="events">
          ${s.events.map(o=>this._renderEvent(o,i,r))}
        </ul>
      </section>
    `)}`:l`<div class="state">${i.empty}</div>`}_renderEvent(e,i,r){let s=e.event_type==="call_missed",o=new Date(e.occurred_at*1e3),a=r.find(c=>c.key===e.source_key)?.label??e.source_name;return l`<li class="event ${s?"missed":"accepted"}">
      <span class="event-icon"><eg-icon name=${s?"phone-off":"phone"}></eg-icon></span>
      <span class="event-copy">
        <span class="event-title">${i.event[e.event_type]}</span>
        ${a?l`<span class="source">${a}</span>`:p}
      </span>
      <time datetime=${o.toISOString()}>${lt(e.occurred_at,this._lang)}</time>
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
    </div>`}};S.styles=pt,d([m({attribute:!1})],S.prototype,"hass",2),d([g()],S.prototype,"_config",2),d([g()],S.prototype,"_events",2),d([g()],S.prototype,"_selectedSource",2),d([g()],S.prototype,"_loading",2),d([g()],S.prototype,"_loaded",2),d([g()],S.prototype,"_error",2),S=d([$("eg-event-history-card")],S);var ai=new Set(["idle","ringing","connecting","active","ended","error"]);function ht(n){return n&&ai.has(n)?n:"idle"}var j={visible:!1,video:"none",actions:[],showOpen:!1,showTimer:!1,showAnswerWindow:!1,busy:!1,isError:!1};function ut(n){switch(n){case"ringing":return{...j,visible:!0,video:"doorbell",actions:["reject","accept"],showOpen:!0,showAnswerWindow:!0};case"connecting":return{...j,visible:!0,video:"doorbell",actions:["cancel","connecting"],showOpen:!0,busy:!0};case"active":return{...j,visible:!0,video:"call",actions:["mic","sound","hangup"],showOpen:!0,showTimer:!0};case"error":return{...j,visible:!0,video:"none",actions:["retry","hangup"],showOpen:!0,isError:!0};case"ended":return{...j,visible:!0,video:"call",actions:["close"],showOpen:!0};default:return{...j}}}function gt(n,t){if(n==="call")return t.camera;if(n==="doorbell")return t.doorbell_camera??t.camera}function ci(n){try{let t=n.getVideoPlaybackQuality?.();return typeof t?.totalVideoFrames=="number"?t.totalVideoFrames:void 0}catch{return}}var li=2,di=1e3;function pi(n){let t=n&&typeof n=="object"&&"name"in n?n.name:void 0;return typeof t=="string"&&/^[A-Za-z]{1,40}$/.test(t)?t:"Error"}function ft(n){if(n.querySelector("img"))return!0;for(let t of n.querySelectorAll("*"))if(t.shadowRoot&&ft(t.shadowRoot))return!0;return!1}function de(n){let t=[...n.querySelectorAll("video")];for(let e of n.querySelectorAll("*"))e.shadowRoot&&t.push(...de(e.shadowRoot));return t}var Me=class{constructor(t=()=>{}){this._onEvent=t;this._last=new WeakMap}tick(t){let e=!1;for(let i of t){if(i.paused&&i.readyState>=li){i.muted=!0,this._onEvent("play_nudge");let a=c=>this._onEvent(`play_err_${pi(c)}`);try{let c=i.play();c&&typeof c.catch=="function"&&c.catch(a)}catch(c){a(c)}}let r=this._last.get(i),s=ci(i);if(this._last.set(i,{t:i.currentTime,f:s}),i.paused||r===void 0)continue;(s!==void 0&&r.f!==void 0&&(s>0||r.f>0)?s>r.f:i.currentTime>r.t)&&(e=!0)}return e}reset(){this._last=new WeakMap}},C=class extends b{constructor(){super(...arguments);this.uiLang="ru";this._provider="pending";this._watch=new Me(e=>this.dispatchEvent(new CustomEvent("video-diag",{detail:{name:e},bubbles:!0,composed:!0})));this._live=!1;this._measurable=!0}connectedCallback(){super.connectedCallback(),this._resolveProvider(),this._watchTimer=window.setInterval(()=>this._checkVideo(),di)}disconnectedCallback(){super.disconnectedCallback(),this._watchTimer&&clearInterval(this._watchTimer),this._watchTimer=void 0,this._setLive(!1,!0)}_checkVideo(){let e=this._provider==="ha"||this._provider==="webrtc",i=de(this.renderRoot),r=i.length>0||!ft(this.renderRoot);this._setLive(e&&this._watch.tick(i),r)}_setLive(e,i){e===this._live&&i===this._measurable||(this._live=e,this._measurable=i,this.dispatchEvent(new CustomEvent("video-live",{detail:{live:e,measurable:i},bubbles:!0,composed:!0})))}async _resolveProvider(){if(customElements.get("ha-camera-stream")){this._provider="ha";return}try{await window.loadCardHelpers?.()}catch{}customElements.get("ha-camera-stream")?this._provider="ha":customElements.get("webrtc-camera")?this._provider="webrtc":this._provider="none"}updated(e){e.has("entity")&&(this._watch.reset(),this._setLive(!1,!0)),this._provider==="webrtc"&&this._syncWebrtc(e)}_syncWebrtc(e){let i=this.renderRoot.querySelector("#webrtc-host");if(!(!i||!this.entity||!this.hass))if(e.has("entity")||e.has("_provider")||!this._webrtcEl){i.replaceChildren();let r=document.createElement("webrtc-camera");r.setConfig({entity:this.entity,muted:!0}),r.hass=this.hass,i.appendChild(r),this._webrtcEl=r}else this._webrtcEl.hass=this.hass}render(){let e=_(this.uiLang).video;if(!this.entity||!this.hass)return this._frame("video-off",e.noVideo);let i=this.hass.states[this.entity];if(!i)return this._frame("video-off",e.cameraUnavailable);switch(this._provider){case"pending":return this._frame("video-off",e.loading);case"ha":return l`
          <ha-camera-stream
            .hass=${this.hass}
            .stateObj=${i}
            .muted=${!0}
          ></ha-camera-stream>
        `;case"webrtc":return l`<div id="webrtc-host"></div>`;default:return this._frame("video-off",e.playerUnavailable)}}_frame(e,i){return l`
      <div class="frame" role="img" aria-label=${i}>
        <eg-icon name=${e}></eg-icon>
        <span>${i}</span>
      </div>
      ${p}
    `}};C.styles=x`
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
  `,d([m({attribute:!1})],C.prototype,"hass",2),d([m()],C.prototype,"entity",2),d([m()],C.prototype,"uiLang",2),d([g()],C.prototype,"_provider",2),C=d([$("eg-call-video")],C);var hi=2;function ui(n){let t=n?.attributes?.supported_features;return typeof t=="number"&&(t&hi)!==0}function gi(n){return n?.attributes?.video_unavailable===!0}function mt(n){return n.ended?"ended":n.isError?"connection_lost":!n.cam||n.cam.state==="unavailable"?"camera_off":n.callCamera&&!ui(n.cam)?n.answered&&!gi(n.cam)?"video_pending":"camera_off":"live"}function Le(n){switch(n){case"video_pending":return"placeholder-pending";case"camera_off":return"placeholder-camera";case"connection_lost":return"placeholder-connection";case"ended":return"dimmed";default:return"video"}}function _t(n){return Le(n)==="video"}var k=class extends b{constructor(){super(...arguments);this.live=!1;this.soundOff=!1;this.stageState="live";this.audioBlocked=!1;this.uiLang="ru";this._videoLive=!1;this._videoMeasurable=!0;this._unmute=()=>{this.dispatchEvent(new CustomEvent("unmute",{bubbles:!0,composed:!0}))};this._onVideoLive=e=>{this._videoLive=e.detail.live,this._videoMeasurable=e.detail.measurable!==!1}}willUpdate(e){(e.has("entity")||Le(this.stageState)!=="video")&&(this._videoLive=!1,this._videoMeasurable=!0)}render(){let e=_(this.uiLang),i=Le(this.stageState);return i==="placeholder-pending"?l`${this._placeholder("loader-circle","muted",_(this.uiLang).video.loading,"")}${this._audioCta()}`:i==="placeholder-camera"?l`${this._placeholder("video-off","muted",e.stage.cameraOff.title,e.stage.cameraOff.sub)}${this._audioCta()}`:i==="placeholder-connection"?l`${this._placeholder("wifi-off","err",e.stage.connectionLost.title,e.stage.connectionLost.sub)}${this._audioCta()}`:l`
      ${i==="video"?l`<eg-call-video
            .hass=${this.hass}
            .uiLang=${this.uiLang}
            .entity=${this.entity}
            @video-live=${this._onVideoLive}
          ></eg-call-video>`:l`<div class="dim" aria-hidden="true"></div>`}
      <div class="top">
        ${this.live&&this._videoLive?l`<span class="live"><span class="live-dot" aria-hidden="true"></span>LIVE</span>`:this.live&&this._videoMeasurable?l`<span class="chip pending"><eg-icon class="spin" name="loader-circle"></eg-icon>${e.video.loading}</span>`:p}
        ${this.soundOff?l`<span class="chip"><eg-icon name="volume-x"></eg-icon>${e.stage.soundOffChip}</span>`:p}
      </div>
      ${this._audioCta()}
    `}_audioCta(){if(!this.audioBlocked)return p;let e=_(this.uiLang);return l`
      <button class="tap" @click=${this._unmute} aria-label=${e.stage.unmuteAria}></button>
      <span class="cta" aria-hidden="true">
        <eg-icon name="volume-x"></eg-icon>${e.stage.unmuteCta}
      </span>
    `}_placeholder(e,i,r,s){return l`
      <div class="fallback ${i}" role="img" aria-label=${r}>
        <eg-icon name=${e}></eg-icon>
        <span class="fb-title">${r}</span>
        ${s?l`<span class="fb-sub">${s}</span>`:p}
      </div>
    `}};k.styles=[M,x`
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
      .chip .spin {
        animation: eg-stage-spin 1s linear infinite;
      }
      @keyframes eg-stage-spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .chip .spin {
          animation: none;
        }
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
    `],d([m({attribute:!1})],k.prototype,"hass",2),d([m()],k.prototype,"entity",2),d([m({type:Boolean})],k.prototype,"live",2),d([m({type:Boolean})],k.prototype,"soundOff",2),d([m()],k.prototype,"stageState",2),d([m({type:Boolean})],k.prototype,"audioBlocked",2),d([m()],k.prototype,"uiLang",2),d([g()],k.prototype,"_videoLive",2),d([g()],k.prototype,"_videoMeasurable",2),k=d([$("eg-call-stage")],k);function bt(n){return n<0?0:n>1?1:n}function fi(n,t,e,i){let r=Math.max(1,e-i);return bt((n-t-i/2)/r)}function mi(n,t){return bt(n/Math.max(1,t))}var _i=.92,vi=800,vt=68,A=class extends b{constructor(){super(...arguments);this.mode="hold";this.disabled=!1;this.label="";this.uiLang="ru";this.status="idle";this._progress=0;this._arming=!1;this._raf=0;this._holdStart=0;this._trackRect=null;this._knobW=vt;this._holdTick=()=>{if(this._progress=mi(performance.now()-this._holdStart,vi),this._progress>=1){this._commit();return}this._raf=requestAnimationFrame(this._holdTick)};this._onHoldDown=e=>{this.disabled||(e.target.setPointerCapture?.(e.pointerId),this._arming=!0,this._holdStart=performance.now(),this._raf=requestAnimationFrame(this._holdTick))};this._onHoldUp=()=>{this._progress<1&&this._reset()};this._onSlideDown=e=>{if(this.disabled)return;let i=e.currentTarget.closest(".track");this._trackRect=i?.getBoundingClientRect()??null;let r=i?.querySelector(".knob");this._knobW=r?.getBoundingClientRect().width||vt,e.target.setPointerCapture?.(e.pointerId),this._arming=!0};this._onSlideMove=e=>{!this._arming||!this._trackRect||(this._progress=fi(e.clientX,this._trackRect.left,this._trackRect.width,this._knobW))};this._onSlideUp=()=>{this._progress>=_i?this._commit():this._reset()};this._onTap=()=>{this.disabled||this._fireOpen()}}get _ariaLabel(){return this.label||_(this.uiLang).open.labelDefault}disconnectedCallback(){super.disconnectedCallback(),this._reset()}updated(e){e.has("status")&&(this.status==="idle"||this.status==="error")&&(this._progress=0)}_fireOpen(){this.dispatchEvent(new CustomEvent("open",{bubbles:!0,composed:!0}))}_reset(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=0,this._trackRect=null}_commit(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=1,this._trackRect=null,this._fireOpen()}render(){let e=this.mode==="tap"?this._renderTap():this.mode==="slide"?this._renderSlide():this._renderHold();return l`
      <div class="wrap" style="--eg-prog:${this._vp()}">
        ${e}
        ${this._caption()}
      </div>
    `}_caption(){let e=_(this.uiLang).open,i="",r="";return this.status==="opened"?(i=e.captionOpened,r="st-opened"):this.status==="error"?(i=e.captionError,r="st-error"):this.status==="opening"?i="":this.mode==="slide"&&(i=e.captionSlideHint),l`<span class="caption ${r}">${i||l`&nbsp;`}</span>`}_labelText(){let e=_(this.uiLang).open;return this.status==="opened"?e.opened:this.status==="opening"?e.opening:this.mode==="slide"?e.slide:e.hold}_barIcon(){return this.status==="opening"?"loader-circle":this.status==="opened"?"lock-open":"key-round"}_knobIcon(){return this.status==="opening"?"loader-circle":"key-round"}_vp(){return this.status==="opening"||this.status==="opened"?1:this._progress}_statusClass(){return this.status==="opened"?"st-opened":this.status==="opening"?"st-opening":this.status==="error"?"st-error":""}_renderTap(){return l`
      <button class="pill tap ${this._statusClass()}" ?disabled=${this.disabled} @click=${this._onTap}
              aria-label=${this._ariaLabel}>
        <div class="fill"></div>
        <span class="content"><eg-icon name=${this._barIcon()}></eg-icon>${this._labelText()}</span>
      </button>
    `}_renderHold(){return l`
      <button
        class="pill hold ${this._arming?"arming":""} ${this._statusClass()}"
        ?disabled=${this.disabled}
        aria-label="${this._ariaLabel} ${_(this.uiLang).open.holdAriaSuffix}"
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
    `],d([m()],A.prototype,"mode",2),d([m({type:Boolean})],A.prototype,"disabled",2),d([m()],A.prototype,"label",2),d([m()],A.prototype,"uiLang",2),d([m()],A.prototype,"status",2),d([g()],A.prototype,"_progress",2),d([g()],A.prototype,"_arming",2),A=d([$("eg-open-control")],A);function N(n){if(n===3)return!0;let t=n&&typeof n=="object"&&"error"in n?n.error:void 0;return!!t&&typeof t=="object"&&t.code===3}function J(n){if(n instanceof Error)return n.message;if(typeof n=="string")return n;if(typeof n=="number")return N(n)?"Connection lost":`\u043E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u044F ${n}`;if(n&&typeof n=="object"){let t=n;if(typeof t.message=="string")return t.message;if(t.error&&typeof t.error.message=="string")return t.error.message}return"\u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043E\u0448\u0438\u0431\u043A\u0430"}function yt(n){if(N(n))return"connection_lost";let t=n&&typeof n=="object"&&"code"in n?n.code:void 0;return typeof t=="string"&&/^[a-z0-9_]{1,40}$/i.test(t)?t:"error"}function xt(n,t,e=!1){return!t||n==="denied"?!1:n==="granted"||e}function wt(n,t,e){return n?t==="denied"?"denied":t==="prompt"&&!e?"prompt":"none":"no_https"}function pe(n){try{n.node&&(n.node.port.onmessage=null,n.node.disconnect()),n.src?.disconnect()}catch{}try{n.stream?.getTracks().forEach(t=>t.stop())}catch{}try{n.ac?.close().catch(()=>{})}catch{}n.node=void 0,n.src=void 0,n.stream=void 0,n.ac=void 0}var Q=class Q{constructor(t,e=()=>{}){this._getConn=t;this._onChange=e;this.active=!1;this.lastError="";this._sent=0}hasGrantedBefore(){try{return typeof localStorage<"u"&&localStorage.getItem(Q._GRANT_KEY)==="1"}catch{return!1}}markGranted(){try{typeof localStorage<"u"&&localStorage.setItem(Q._GRANT_KEY,"1")}catch{}}async queryPermission(){try{return(await navigator.permissions?.query({name:"microphone"}))?.state??"unknown"}catch{return"unknown"}}get secure(){return typeof window<"u"&&window.isSecureContext===!0}stats(){let t=this._getConn();return{active:this.active,engaged:this.engaged,handler:this._sub!==void 0,sub:t!==void 0&&this._sub!==void 0&&this._sub.socket===t.socket,sent:this._sent}}get engaged(){return this.active||this._starting!==void 0}start(){if(this.active)return Promise.resolve();if(this._starting)return this._starting;let t={};this._run=t,this._sent=0,this._emit("ul_start");let e=this._start(t).finally(()=>{this._starting===e&&(this._starting=void 0,this._onChange())});return this._starting=e,this._onChange(),e}async _start(t){let e=this._getConn();if(!e){this._fail("\u043D\u0435\u0442 \u0441\u0432\u044F\u0437\u0438 \u0441 Home Assistant");return}if(!navigator.mediaDevices?.getUserMedia){this._fail("\u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D (\u043D\u0443\u0436\u0435\u043D HTTPS-origin)");return}let i={};this._startRes=i;let r=()=>this._run===t?!1:(pe(i),!0);try{let s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!0,noiseSuppression:!0,autoGainControl:!0}});if(i.stream=s,r())return;let o=window.AudioContext||window.webkitAudioContext,a=new o;i.ac=a;let c=a.sampleRate;if(await this._subscribing?.catch(()=>{}),r())return;if(!this._validSub(e,c))try{await this._subscribe(e,c)}catch(u){if(!N(u))throw u;this._emit("ul_lost")}if(r()||(await a.audioWorklet.addModule(this._workletUrl()),r()))return;let h=new AudioWorkletNode(a,"eg-pcm-int16",{numberOfOutputs:0});i.node=h,h.port.onmessage=u=>{this._sendFrame(u.data,c,h)};let f=a.createMediaStreamSource(s);i.src=f,f.connect(h),this._startRes===i&&(this._startRes=void 0),this._ctx={ac:a,stream:s,node:h,src:f},this._emit("ul_on"),this.active=!0,this.lastError="",this.markGranted(),this._onChange()}catch(s){if(r())return;pe(i),this._fail(J(s))}}stop(){this.engaged&&this._emit("ul_stop"),this._run=void 0,this._starting=void 0,this._startRes&&pe(this._startRes),this._startRes=void 0;let t=this._ctx;if(t&&pe(t),this._ctx=void 0,this.active=!1,this._wUrl){try{URL.revokeObjectURL(this._wUrl)}catch{}this._wUrl=void 0}this._onChange()}_validSub(t,e){let i=this._sub;if(!(!i||!t.socket||i.socket!==t.socket||i.sampleRate!==e))return i}_subscribe(t,e){let i=(async()=>{try{let s={handlerId:(await t.sendMessagePromise({type:"elektronny_gorod/intercom_uplink",sample_rate:e})).handler_id,sampleRate:e,socket:t.socket};return this._sub=s,this._emit("ul_sub"),s}finally{this._subscribing=void 0}})();return this._subscribing=i,i}_sendFrame(t,e,i){let r=this._getConn(),s=r?.socket;if(!r||!s||s.readyState!==1)return;let o=this._validSub(r,e);if(!o){this._subscribing||(this._emit("ul_resub"),this._subscribe(r,e).catch(c=>{N(c)?this._emit("ul_lost"):this._ctx?.node===i&&this._fail(J(c))}));return}let a=new Uint8Array(1+t.byteLength);a[0]=o.handlerId,a.set(new Uint8Array(t.buffer),1),s.send(a),this._sent++}_emit(t){try{this.onEvent?.(t)}catch{}}_fail(t){this._emit("ul_err"),this.lastError=t,this.stop()}_workletUrl(){if(this._wUrl)return this._wUrl;let t=`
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
      registerProcessor("eg-pcm-int16", EgPcmInt16);`;return this._wUrl=URL.createObjectURL(new Blob([t],{type:"application/javascript"})),this._wUrl}};Q._GRANT_KEY="eg-intercom-mic-granted";var he=Q;var bi=8e3;function yi(n){let t=~n&255,e=t>>4&7,r=(((t&15)<<3)+132<<e)-132;return t&128?0-r:r}var xi=(()=>{let n=new Float32Array(256);for(let t=0;t<256;t++)n[t]=yi(t)/32768;return n})();function wi(n){let t=new Float32Array(n.length);for(let e=0;e<n.length;e++)t[e]=xi[n[e]];return t}function ki(n){let t=atob(n),e=new Uint8Array(t.length);for(let i=0;i<t.length;i++)e[i]=t.charCodeAt(i);return e}function $i(n,t,e){if(t===e||n.length===0)return n;let i=Math.max(1,Math.round(n.length*e/t)),r=new Float32Array(i),s=t/e;for(let o=0;o<i;o++){let a=o*s,c=Math.floor(a),h=a-c,f=n[Math.min(c,n.length-1)],u=n[Math.min(c+1,n.length-1)];r[o]=f+(u-f)*h}return r}var Si={target:.08,max:.25,min:.01},He=class{constructor(t=Si){this._opts=t;this._next=0}schedule(t,e){let i=this._next-t;if(i<this._opts.min)this._next=t+this._opts.target;else if(i>this._opts.max)return null;let r=this._next;return this._next+=e,r}reset(){this._next=0}lead(t){return Math.max(0,this._next-t)}},Ai=160,ue=class{constructor(t,e=()=>{}){this._getConn=t;this._onChange=e;this.active=!1;this.lastError="";this._rx=0;this._played=0;this._dropped=0;this._muted=!1;this._sched=new He;this._sources=new Set;this._nativeRate=!0;this._onReady=()=>{let t=this._run,e=this._getConn();if(!t||!this.active||!e?.socket||this._sub?.socket===e.socket||this._resubscribing)return;this._sub=void 0,this._sched.reset(),this._emit("dl_resub");let i=this._subscribe(e,t).then(()=>this._emit("dl_sub")).catch(r=>{this._lostOrFail(t,r)}).finally(()=>{this._resubscribing===i&&(this._resubscribing=void 0)});this._resubscribing=i}}get engaged(){return this.active||this._starting!==void 0}get blocked(){return this.engaged&&this._ac?.state!=="running"}get muted(){return this._muted}stats(){let t=this._ac;return{sub:this._sub!==void 0,active:this.active,muted:this._muted,ctx:t?.state??"none",buf_ms:t?Math.round(this._sched.lead(t.currentTime)*1e3):0,rx:this._rx,played:this._played,dropped:this._dropped}}setMuted(t){this._muted=t,this._gain&&(this._gain.gain.value=t?0:1)}prime(){let t=this._ensureContext();t&&t.state!=="running"&&t.resume().then(this._onChange,()=>{this._emit("ctx_resume_err"),this._onChange()})}start(){if(this.active)return Promise.resolve();if(this._starting)return this._starting;let t={};this._run=t;let e=this._start(t).finally(()=>{this._starting===e&&(this._starting=void 0),this._onChange()});return this._starting=e,e}stop(){this._run=void 0,this._starting=void 0,this._resubscribing=void 0,this.active=!1,this._dropSub(),this._detachReady(),this._silence(),this._ac&&this._ac.state==="running"&&this._ac.suspend().catch(()=>{}),this._onChange()}dispose(){this.stop();let t=this._ac;this._ac=void 0,this._gain=void 0,t&&(t.removeEventListener("statechange",this._onChange),t.close().catch(()=>{}))}async _start(t){this._rx=0,this._played=0,this._dropped=0;let e=this._getConn();if(!e){this._fail(t,"\u043D\u0435\u0442 \u0441\u0432\u044F\u0437\u0438 \u0441 Home Assistant");return}this.prime(),this._attachReady(e);let i=!1;try{await this._subscribe(e,t)}catch(r){if(!this._lostOrFail(t,r))return;i=!0}this._run===t&&(i||this._emit("dl_sub"),this.active=!0,this.lastError="",i&&e.socket&&this._onReady())}_lostOrFail(t,e){return this._emit(`dl_err_${yt(e)}`),N(e)?!0:(this._fail(t,J(e)),!1)}async _subscribe(t,e){let i=await t.subscribeMessage(s=>this._onEvent(s,e),{type:"elektronny_gorod/intercom_downlink"},{resubscribe:!1}),r=t.socket;if(this._run!==e||!r){i().catch(()=>{});return}this._sub={unsub:i,socket:r}}_onEvent(t,e){if(this._run===e){if("ended"in t){this._emit("dl_ended"),this.stop();return}t.codec!=="PCMU"||typeof t.data!="string"||this._play(wi(ki(t.data)),t.sample_rate??bi)}}_play(t,e){let i=this._ac,r=this._gain,s=Math.round(t.length/Ai);if(this._rx+=s,!i||!r||i.state!=="running"||t.length===0){this._dropped+=s;return}let o=this._sched.schedule(i.currentTime,t.length/e);if(o===null){this._dropped+=s;return}this._played+=s;let a=i.createBufferSource();a.buffer=this._buffer(i,t,e),a.connect(r),a.onended=()=>{this._sources.delete(a),a.disconnect()},this._sources.add(a),a.start(o)}_buffer(t,e,i){if(this._nativeRate)try{let o=t.createBuffer(1,e.length,i);return o.getChannelData(0).set(e),o}catch{this._nativeRate=!1}let r=$i(e,i,t.sampleRate),s=t.createBuffer(1,r.length,t.sampleRate);return s.getChannelData(0).set(r),s}_ensureContext(){if(this._ac)return this._ac;let t=window.AudioContext||window.webkitAudioContext;if(!t)return;let e=new t,i=e.createGain();return i.gain.value=this._muted?0:1,i.connect(e.destination),e.addEventListener("statechange",this._onChange),e.addEventListener("statechange",()=>this._emit(`ctx_${e.state}`)),this._ac=e,this._gain=i,e}_attachReady(t){this._readyConn!==t&&(this._detachReady(),t.addEventListener?.("ready",this._onReady),this._readyConn=t)}_detachReady(){this._readyConn?.removeEventListener?.("ready",this._onReady),this._readyConn=void 0}_dropSub(){let t=this._sub;this._sub=void 0,t&&this._getConn()?.socket===t.socket&&t.unsub().catch(()=>{})}_silence(){for(let t of this._sources)try{t.onended=null,t.stop(),t.disconnect()}catch{}this._sources.clear(),this._sched.reset()}_emit(t){try{this.onEvent?.(t)}catch{}}_fail(t,e){this._run===t&&(this.lastError=e,this.stop())}};var St="custom_components.elektronny_gorod.card",Ei="eg-card diag ",Ri={intervalMs:2e3,minGapMs:500},Ci=20;function At(n){let t=/Android/i.test(n)?"android":/iPhone|iPad|iPod/i.test(n)?"ios":/Macintosh|Mac OS X/i.test(n)?"mac":/Windows/i.test(n)?"windows":/Linux|X11/i.test(n)?"linux":"other",e=/Edg\//.test(n)?`edge${ge(n,/Edg\/(\d+)/)}`:/Firefox\//.test(n)?`firefox${ge(n,/Firefox\/(\d+)/)}`:/Chrome\//.test(n)?`chrome${ge(n,/Chrome\/(\d+)/)}`:/Safari\//.test(n)||/AppleWebKit/.test(n)?`safari${ge(n,/Version\/(\d+)/)}`:"other",i=[t,e];return(/; wv\)/.test(n)||/iPhone|iPad/.test(n)&&!/Safari\//.test(n))&&i.push("webview"),/Home ?Assistant/i.test(n)&&i.push("ha-app"),i.join("/")}function ge(n,t){return t.exec(n)?.[1]??""}function Et(n){let t=new Map,e=[];for(let o of n)e.push(o),typeof o.id=="string"&&t.set(o.id,o);let i=e.find(o=>o.type==="transport"&&typeof o.selectedCandidatePairId=="string"),r=(i&&t.get(i.selectedCandidatePairId))??e.find(o=>o.type==="candidate-pair"&&(o.selected===!0||o.nominated===!0&&o.state==="succeeded")),s={};if(r){let o=t.get(r.localCandidateId),a=t.get(r.remoteCandidateId);s.pair={state:r.state,local:kt(o),remote:kt(a),rtt_ms:typeof r.currentRoundTripTime=="number"?Math.round(r.currentRoundTripTime*1e3):void 0}}for(let o of e){if(o.type!=="inbound-rtp")continue;let a=o.kind??o.mediaType;a==="video"?s.in_video=$t(o,["bytesReceived","packetsReceived","packetsLost","framesReceived","framesDecoded","framesDropped","keyFramesDecoded","pliCount","nackCount","freezeCount"]):a==="audio"&&(s.in_audio=$t(o,["bytesReceived","packetsReceived","packetsLost"]))}return s}function kt(n){if(!n)return;let t=typeof n.candidateType=="string"?n.candidateType:"?",e=typeof n.protocol=="string"?n.protocol:"?",i=typeof n.relayProtocol=="string"?`/${n.relayProtocol}`:"";return`${t}/${e}${i}`}function $t(n,t){let e={};for(let i of t)typeof n[i]=="number"&&(e[i]=n[i]);return e}var Ti=/(^|_)(address|ip|port|url|token|candidate|place|account|call_?id|entity)/i,Pi=/\b(?:\d{1,3}\.){3}\d{1,3}\b/,Mi=/\b[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}\b/i;function Oe(n){if(Array.isArray(n))return n.map(Oe);if(n&&typeof n=="object"){let t={};for(let[e,i]of Object.entries(n))Ti.test(e)||i===void 0||(t[e]=Oe(i));return t}return typeof n=="string"&&(Pi.test(n)||Mi.test(n)||/:\/\//.test(n))?"[scrubbed]":n}function Rt(n,t){let e=[...n.querySelectorAll(t)];for(let i of n.querySelectorAll("*"))i.shadowRoot&&e.push(...Rt(i.shadowRoot,t));return e}var Ct=[["ha-web-rtc-player","webrtc"],["ha-hls-player","hls"],["webrtc-camera","webrtc-camera"]];function Tt(n){return Ct.filter(([t])=>Rt(n,t).length>0).map(([,t])=>t)}function Ne(n){let e=n.getRootNode().host?.localName??"?";return Ct.find(([i])=>i===e)?.[1]??e}function Pt(n){let t=typeof n.getVideoPlaybackQuality=="function"?n.getVideoPlaybackQuality():void 0;return{by:Ne(n),paused:n.paused,muted:n.muted,rs:n.readyState,ct:Math.round((n.currentTime||0)*10)/10,frames:t?.totalVideoFrames,dropped:t?.droppedVideoFrames,w:n.videoWidth||void 0,h:n.videoHeight||void 0}}var De="__egCallPeerConnections";function Mt(n=window){let t=n,e=t.RTCPeerConnection;if(t[De]||typeof e!="function"||typeof WeakRef!="function")return;let i=new Set,r=class extends e{constructor(...o){super(...o),i.add(new WeakRef(this))}};t.RTCPeerConnection=r,t[De]=i}function Lt(n,t=window){let e=t[De],i=n.srcObject;if(!e||!i||typeof i.getTracks!="function")return;let r=new Set(i.getTracks());for(let s of e){let o=s.deref();if(!o||o.connectionState==="closed"){e.delete(s);continue}if(o.getReceivers().some(a=>r.has(a.track)))return o}}var fe=class{constructor(t,e,i=Ri,r=()=>Date.now()){this._collect=t;this._send=e;this._opts=i;this._now=r;this._pending=[];this._lastSent=Number.NEGATIVE_INFINITY;this._seq=0;this._t0=0;this._epoch=0;this._chain=Promise.resolve()}get running(){return this._timer!==void 0}start(t="start"){if(this.running){this.event(t);return}this._t0=this._now(),this._seq=0,this._lastSent=Number.NEGATIVE_INFINITY,this._timer=setInterval(()=>this._tick(),this._opts.intervalMs),this.event(t)}event(t){if(!this.running)return;this._pending[this._pending.length-1]!==t&&this._pending.length<Ci&&this._pending.push(t);let e=this._lastSent+this._opts.minGapMs-this._now();e<=0?this._flush():this._flushTimer||(this._flushTimer=setTimeout(()=>{this._flushTimer=void 0,this._flush()},e))}stop(t="stop"){this.running&&(clearInterval(this._timer),this._timer=void 0,this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0,this._pending.push(t),this._flush())}cancel(){this._timer&&clearInterval(this._timer),this._timer=void 0,this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0,this._pending=[],this._epoch++}_tick(){this._now()-this._lastSent<this._opts.minGapMs||this._flush()}_flush(){this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0;let t=this._pending;this._pending=[],this._lastSent=this._now();let e=++this._seq,i=(this._lastSent-this._t0)/1e3,r=this._epoch;this._chain=this._chain.then(()=>this._emit(t,e,i,r))}async _emit(t,e,i,r){if(r!==this._epoch)return;let s;try{s=await this._collect()}catch{s={collect_error:!0}}if(r!==this._epoch)return;let o=Oe({seq:e,t:Math.round(i*10)/10,ev:t,...s});try{await this._send(Ei+JSON.stringify(o))}catch{}}};var Li=new Set(["slide","hold","tap"]);function Ht(n,t){return n&&Li.has(n)?n:t?"slide":"hold"}function Ot(){return typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(pointer: coarse)").matches}var Hi=500,Oi=["pause","playing","waiting","stalled","error","emptied"],me=new Set(["ringing","connecting","active","error"]),Di=6e3,Ni=3e3,Dt=3e4,Ui=2500,y=class extends b{constructor(){super(...arguments);this._config={};this._muted=!1;this._audioBlocked=!1;this._compactVideoLive=!1;this._micActive=!1;this._micPerm="unknown";this._openStatus="idle";this._now=Date.now();this._ringingSince=0;this._errDismissed=new Set;this._endedEntity="";this._endedDuration="";this._doorbells=[];this._openAction="hold";this._prevKey="";this._detached=!1;this._activeGen=0;this._prevPhases=new Map;this._mic=new he(()=>this.hass?.connection,()=>{this._micActive=this._mic.engaged,this.requestUpdate()});this._diag=new fe(()=>this._collectDiag(),e=>this.hass?.callService("system_log","write",{message:e,level:"info",logger:St}));this._diagVideos=new WeakSet;this._downlink=new ue(()=>this.hass?.connection,()=>{this._audioBlocked=this._downlink.blocked,this.requestUpdate()});this._clearEnded=()=>{this._endedHide&&(clearTimeout(this._endedHide),this._endedHide=void 0),this._endedEntity="",this.requestUpdate()};this._unmute=()=>{this._downlink.prime(),this._muted=!1,this._downlink.setMuted(!1)};this._answer=()=>{this._config.layout!=="compact"&&this._downlink.prime(),this._diagStart("answer_tap"),this.hass?.callService("elektronny_gorod","answer")};this._hangup=()=>{this._diagEvent("hangup_tap"),this.hass?.callService("elektronny_gorod","hangup")};this._toggleMute=()=>{this._downlink.prime(),this._muted=!this._muted,this._downlink.setMuted(this._muted)};this._toggleMic=async()=>{this._mic.engaged?this._mic.stop():await this._mic.start(),this._micPerm=await this._mic.queryPermission()};this._open=async()=>{let e=this._active?.lock;if(!(!e||!this.hass)){this._openStatus="opening";try{await this.hass.callService("lock","unlock",{entity_id:e}),this._openStatus="opened"}catch{this._openStatus="error"}this._openReset&&clearTimeout(this._openReset),this._openReset=window.setTimeout(()=>{this._openStatus="idle",this.requestUpdate()},Ni)}};this._dismiss=()=>{this.dispatchEvent(new CustomEvent("eg-dismiss",{bubbles:!0,composed:!0}))};this._retry=()=>{this._answer()};this._onCompactVideoLive=e=>{this._compactVideoLive=e.detail.live,this._onDiagVideoLive(e)};this._onDiagWsReady=()=>this._diagEvent("ws_ready");this._onDiagWsDisconnected=()=>this._diagEvent("ws_disconnected");this._onDiagVisibility=()=>this._diagEvent(`vis_${document.visibilityState}`);this._onDiagPageHide=()=>this._diagStop("pagehide");this._onDiagVideoLive=e=>{this._diagEvent(e.detail.live?"video_live":"video_stall")};this._onDiagVideo=e=>{this._diagEvent(e.detail.name)}}setConfig(e){let i=e?.doorbells??(e?.call_state?[{call_state:e.call_state,doorbell_camera:e.doorbell_camera,lock:e.lock,name:e.name,address:e.address}]:[]);if(!i.length||i.some(r=>!r.call_state))throw new Error("eg-intercom-call-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'doorbells' (\u0441 call_state) \u0438\u043B\u0438 'call_state'");this._config=e,this._doorbells=i,e.diagnostics===!1?this._diagStop("",!1):typeof window<"u"&&Mt(),this._openAction=Ht(e.open_action,Ot())}getCardSize(){return 8}static getStubConfig(){return{camera:"",doorbells:[{call_state:"",doorbell_camera:"",lock:""}]}}connectedCallback(){super.connectedCallback(),this._detached&&(this._detached=!1,this._endedEntity&&this._clearEnded(),this._prevKey="",this._syncPhase(!0))}disconnectedCallback(){super.disconnectedCallback(),this._detached=!0,this._activeGen++,this._diagStop("card_removed"),this._mic.stop(),this._downlink.dispose(),this._stopTick(),this._errHide&&clearTimeout(this._errHide),this._openReset&&clearTimeout(this._openReset),this._endedHide&&clearTimeout(this._endedHide)}_phaseOf(e){let i=this.hass?.states[e.call_state]?.state;return ht(i)}get _active(){let e=this._doorbells.find(i=>me.has(this._phaseOf(i))&&!this._errDismissed.has(i.call_state));if(e)return e;if(this._endedEntity)return this._doorbells.find(i=>i.call_state===this._endedEntity)}get _phase(){let e=this._active;if(!e)return"idle";let i=this._phaseOf(e);return me.has(i)?i:e.call_state===this._endedEntity?"ended":"idle"}get _intercomName(){let e=this._active;if(e?.name)return e.name;let r=(e?this.hass?.states[e.call_state]?.attributes:void 0)?.intercom_name;return(typeof r=="string"?r.replace(/\s+/g," ").trim():"")||this._config.name||_(this._lang).nameFallback}get _address(){return this._active?.address??this._config.address??""}get _lang(){return ae(this.hass)}get _startedAtMs(){let e=this._active,i=e?this.hass?.states[e.call_state]?.attributes?.started_at:void 0;if(typeof i!="string")return;let r=Date.parse(i);return Number.isNaN(r)?void 0:r}willUpdate(e){if(e.has("hass")){for(let i of this._doorbells){let r=this._phaseOf(i),s=this._prevPhases.get(i.call_state);this._prevPhases.set(i.call_state,r),this._errDismissed.has(i.call_state)&&r!=="error"&&this._errDismissed.delete(i.call_state),r==="ended"&&s!==void 0&&me.has(s)&&s!=="error"&&!this._detached&&this._enterEnded(i),this._endedEntity===i.call_state&&me.has(r)&&this._clearEnded()}this._detached||this._syncPhase(!1)}}_syncPhase(e){let i=this._active,r=i?`${i.call_state}|${this._phase}`:"idle";r!==this._prevKey&&(this._prevKey=r,this._onPhase(this._phase,i,e))}_enterEnded(e){this._endedDuration=this._durationOf(e),this._endedEntity=e.call_state,this._endedHide&&clearTimeout(this._endedHide),this._endedHide=window.setTimeout(()=>this._clearEnded(),Ui)}_durationOf(e){let i=this.hass?.states[e.call_state]?.attributes?.started_at;if(typeof i!="string")return"";let r=Date.parse(i);return Number.isNaN(r)?"":this._mmss(Math.max(0,Math.floor((Date.now()-r)/1e3)))}_onPhase(e,i,r=!1){e==="active"?this._diagStart("phase_active"):e==="connecting"?this._diagEvent("phase_connecting"):e!=="ringing"&&this._diagStop(`phase_${e}`),e==="active"?this._enterActive(r):e==="ringing"?(this._ringingSince=Date.now(),this._startTick()):this._exitActive(),e==="error"&&i&&this._scheduleErrDismiss(i.call_state),(e==="idle"||e==="ringing")&&(this._openStatus="idle")}async _enterActive(e=!1){let i=++this._activeGen,r=()=>i===this._activeGen&&this.isConnected&&this._phase==="active";if(e||(this._muted=!1),this._config.layout!=="compact"&&(this._downlink.setMuted(this._muted),this._downlink.start()),this._startTick(),this._config.mic===!1||(this._micPerm=await this._mic.queryPermission(),!r()))return;if(this._config.mic_autostart!==!1&&xt(this._micPerm,this._mic.secure,this._mic.hasGrantedBefore())){if(await this._mic.start(),!r())return;this._micPerm=await this._mic.queryPermission()}}_exitActive(){this._activeGen++,this._mic.stop(),this._downlink.stop(),this._stopTick(),this._audioBlocked=!1}_startTick(){this._stopTick(),this._now=Date.now(),this._tick=window.setInterval(()=>{this._now=Date.now()},1e3)}_stopTick(){this._tick&&(clearInterval(this._tick),this._tick=void 0)}_scheduleErrDismiss(e){this._errHide&&clearTimeout(this._errHide),this._errHide=window.setTimeout(()=>{this._errDismissed=new Set(this._errDismissed).add(e),this.requestUpdate()},Di)}_timerText(){let e=this._startedAtMs;if(e===void 0)return"";let i=Math.max(0,Math.floor((this._now-e)/1e3));return this._mmss(i)}_mmss(e){let i=String(Math.floor(e/60)).padStart(2,"0"),r=String(e%60).padStart(2,"0");return`${i}:${r}`}_answerWindow(){if(!this._ringingSince)return{text:"",fraction:0};let e=Math.max(0,Dt-(this._now-this._ringingSince)),i=Math.ceil(e/1e3);return{text:`${Math.floor(i/60)}:${String(i%60).padStart(2,"0")}`,fraction:e/Dt}}_stageState(e,i,r){return mt({ended:r==="ended",isError:e.isError,callCamera:i!==void 0&&i===this._config.camera,answered:r==="active",cam:i?this.hass?.states[i]:void 0})}get _micBanner(){return this._config.mic===!1||this._phase!=="active"||this._micActive?"none":wt(this._mic.secure,this._micPerm,this._mic.hasGrantedBefore())}get _micBlocked(){return!this._mic.secure||this._micPerm==="denied"}render(){let e=this._active;if(!e)return this._renderIdle();let i=this._phase,r=ut(i),s=gt(r.video,{camera:this._config.camera,doorbell_camera:e.doorbell_camera});if(this._config.layout==="compact")return this._renderCompact(e,i,r,s);let o=this._stageState(r,s,i);return l`
      <ha-card class="phase-${i}">
        <div class="content">
          ${this._renderHeader()}
          ${this._renderStatus(r,i)}
          <div class="stage">
            <eg-call-stage
              .hass=${this.hass}
              .uiLang=${this._lang}
              .entity=${s}
              .live=${o==="live"}
              .soundOff=${i==="active"&&this._muted&&!this._audioBlocked}
              .stageState=${o}
              .audioBlocked=${this._audioBlocked}
              @unmute=${this._unmute}
              @video-live=${this._onDiagVideoLive}
              @video-diag=${this._onDiagVideo}
            ></eg-call-stage>
          </div>
          <div class="controls">
            ${(()=>{let a=this._micBanner;return a!=="none"?this._renderMicBanner(a):p})()}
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
        <button class="close" @click=${this._dismiss} aria-label=${_(this._lang).minimize}>
          <eg-icon name="x"></eg-icon>
        </button>
      </header>
    `}_renderStatus(e,i){let r=e.showTimer&&this._config.timer!=="off",s=e.showAnswerWindow?this._answerWindow():null;return l`
      <div class="statusrow">
        <div class="strow">
          <span class="badge" style="--badge:${Pe(i)}">
            <span class="dot" aria-hidden="true"></span>
            <span>${_(this._lang).status[i]??""}</span>
          </span>
          ${s?l`<span class="countdown"><eg-icon name="timer"></eg-icon>${s.text}</span>`:r?l`<span class="timer">${this._timerText()}</span>`:i==="ended"&&this._endedDuration?l`<span class="timer ended-dur">${this._endedDuration}</span>`:p}
        </div>
        ${s?l`<div class="window"><div class="fill" style="width:${s.fraction*100}%"></div></div>`:p}
      </div>
    `}_doorbellNames(){return this._doorbells.map(e=>{let i=this.hass?.states[e.call_state]?.attributes?.intercom_name;return e.name??(typeof i=="string"?i:"")}).filter(Boolean)}_renderIdle(){let e=this._doorbellNames();return l`
      <ha-card class="idle">
        <div class="idle-box" role="status">
          <div class="idle-ico"><eg-icon name="door-closed"></eg-icon></div>
          <div class="idle-title">${this._config.idle_text??_(this._lang).idle.title}</div>
          <div class="idle-sub">${_(this._lang).idle.sub}</div>
          ${e.length?l`<div class="idle-chips">
                ${e.map(i=>l`<span class="chip"><eg-icon name="door-open"></eg-icon>${i}</span>`)}
              </div>`:p}
        </div>
      </ha-card>
    `}_renderCompact(e,i,r,s){let o=this._stageState(r,s,i);return l`
      <ha-card class="compact phase-${i}">
        <div class="cx-thumb">
          ${_t(o)?l`<eg-call-video
                .hass=${this.hass}
                .entity=${s}
                @video-live=${this._onCompactVideoLive}
                @video-diag=${this._onDiagVideo}
              ></eg-call-video>`:p}
          ${o==="live"&&this._compactVideoLive?l`<span class="cx-live">LIVE</span>`:p}
        </div>
        <div class="cx-info">
          <span class="cx-name" title=${this._intercomName}>${this._intercomName}</span>
          <span class="cx-status" style="--badge:${Pe(i)}">
            <span class="cx-dot" aria-hidden="true"></span>
            <span>${this._compactStatus(i)}</span>
          </span>
        </div>
        <div class="cx-btns">
          ${r.showOpen&&e.lock?this._quickBtn("key-round",_(this._lang).open.slide,this._open,"q-open"):p}
          ${r.actions.map(a=>this._quickAction(a))}
        </div>
      </ha-card>
    `}get _diagEnabled(){return this._config.diagnostics!==!1}_diagStart(e){if(this._diagEnabled){if(!this._diag.running){this._downlink.onEvent=r=>this._diagEvent(r),this._mic.onEvent=r=>this._diagEvent(r);let i=this.hass?.connection;i?.addEventListener?.("ready",this._onDiagWsReady),i?.addEventListener?.("disconnected",this._onDiagWsDisconnected),this._diagConn=i,document.addEventListener("visibilitychange",this._onDiagVisibility),window.addEventListener("pagehide",this._onDiagPageHide)}this._diag.start(e)}}_diagEvent(e){this._diagEnabled&&this._diag.event(e)}_diagStop(e,i=!0){if(!i)this._diag.cancel();else if(this._diag.running)this._diag.stop(e);else return;this._downlink.onEvent=void 0,this._mic.onEvent=void 0,this._diagConn?.removeEventListener?.("ready",this._onDiagWsReady),this._diagConn?.removeEventListener?.("disconnected",this._onDiagWsDisconnected),this._diagConn=void 0,document.removeEventListener("visibilitychange",this._onDiagVisibility),window.removeEventListener("pagehide",this._onDiagPageHide)}async _collectDiag(){let e=this.shadowRoot,i=e?de(e):[];for(let s of i){if(this._diagVideos.has(s))continue;this._diagVideos.add(s);let o=Ne(s);for(let a of Oi)s.addEventListener(a,()=>this._diagEvent(`v_${a}_${o}`))}let r;for(let s of i){let o=Lt(s);if(o){r={conn:o.connectionState,ice:o.iceConnectionState};try{let a=await Promise.race([o.getStats(),new Promise(c=>setTimeout(()=>c(void 0),Hi))]);a&&Object.assign(r,Et(a.values()))}catch{r.stats_error=!0}break}}return{ph:this._phase,vis:document.visibilityState,ua:At(navigator.userAgent??""),stream:e?Tt(e):[],video:i.map(Pt),rtc:r,dl:this._downlink.stats(),ul:this._mic.stats()}}_quickAction(e){let i=_(this._lang).action;switch(e){case"accept":return this._quickBtn("phone",i.accept,this._answer,"q-accept");case"reject":case"cancel":case"hangup":return this._quickBtn("phone-off",i.hangup,this._hangup,"q-reject");case"close":return this._quickBtn("x",i.close,this._clearEnded,"");default:return p}}_quickBtn(e,i,r,s){return l`
      <button class="q-btn ${s}" @click=${r} aria-label=${i}>
        <eg-icon name=${e}></eg-icon>
      </button>
    `}_compactStatus(e){let i=_(this._lang).compact;return e==="ringing"?`${i.call} \xB7 ${this._answerWindow().text}`:e==="active"?`${i.talk} \xB7 ${this._timerText()}`:e==="connecting"?i.connecting:e==="ended"?this._endedDuration?`${i.ended} \xB7 ${this._endedDuration}`:i.ended:e==="error"?i.error:""}_renderMicBanner(e){let i=_(this._lang).micBanner[e];return l`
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
    `}_circle(e,i,r,s=""){return l`
      <button class="circle ${s}" @click=${r} aria-label=${i}>
        <span class="ic"><eg-icon name=${e}></eg-icon></span>
        <small>${i}</small>
      </button>
    `}_renderActions(e){return l`<div class="actions">${e.actions.map(i=>this._renderAction(i))}</div>`}_renderAction(e){let i=_(this._lang).action;switch(e){case"accept":return this._circle("phone",i.accept,this._answer,"accept");case"reject":return this._circle("phone-off",i.reject,this._hangup,"reject");case"cancel":return this._circle("phone-off",i.cancel,this._hangup,"reject");case"connecting":return this._spinnerBtn(i.connecting);case"mic":return this._config.mic===!1?p:this._renderMic();case"sound":return this._audioBlocked?this._circle("volume-x",i.soundOff,this._unmute,"warn"):this._circle(this._muted?"volume-x":"volume-2",i.sound,this._toggleMute);case"hangup":return this._circle("phone-off",i.hangup,this._hangup,"reject");case"retry":return this._circle("refresh-cw",i.retry,this._retry,"retry");case"close":return this._circle("x",i.close,this._clearEnded);default:return p}}_spinnerBtn(e){return l`
      <div class="circle spinner-btn" role="status" aria-label=${e} aria-busy="true">
        <span class="ic"><eg-icon class="spin" name="loader-circle"></eg-icon></span>
        <small>${e}</small>
      </div>
    `}_renderMic(){let e=_(this._lang).action;if(this._micBlocked)return this._circle("mic-off",e.micNoAccess,this._toggleMic,"mic-blocked");let i=this._micActive?"mic":"mic-off",r=this._micActive?e.micOff:e.micOn;return l`<button class="circle" @click=${this._toggleMic} aria-label=${r}>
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
    `],d([m({attribute:!1})],y.prototype,"hass",2),d([g()],y.prototype,"_config",2),d([g()],y.prototype,"_muted",2),d([g()],y.prototype,"_audioBlocked",2),d([g()],y.prototype,"_compactVideoLive",2),d([g()],y.prototype,"_micActive",2),d([g()],y.prototype,"_micPerm",2),d([g()],y.prototype,"_openStatus",2),d([g()],y.prototype,"_now",2),d([g()],y.prototype,"_ringingSince",2),d([g()],y.prototype,"_errDismissed",2),d([g()],y.prototype,"_endedEntity",2),d([g()],y.prototype,"_endedDuration",2),y=d([$("eg-intercom-call-card")],y);window.customCards=window.customCards||[];window.customCards.push({type:"eg-intercom-call-card",name:"EG Intercom \u2014 Call screen / \u042D\u0413 \u0414\u043E\u043C\u043E\u0444\u043E\u043D \u2014 \u042D\u043A\u0440\u0430\u043D \u0432\u044B\u0437\u043E\u0432\u0430",description:"Doorbell incoming call & talk: video+audio, open door, accept/hang up, mic \u2014 one card for all intercoms. \u0412\u0445\u043E\u0434\u044F\u0449\u0438\u0439 \u0432\u044B\u0437\u043E\u0432 \u0438 \u0440\u0430\u0437\u0433\u043E\u0432\u043E\u0440 \u0441 \u0434\u043E\u043C\u043E\u0444\u043E\u043D\u043E\u043C: \u0432\u0438\u0434\u0435\u043E+\u0437\u0432\u0443\u043A, \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C, \u043F\u0440\u0438\u043D\u044F\u0442\u044C/\u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C, \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D.",preview:!1});export{y as EgIntercomCallCard};
