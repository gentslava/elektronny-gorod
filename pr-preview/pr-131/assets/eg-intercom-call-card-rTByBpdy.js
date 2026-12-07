var Ue=Object.defineProperty,He=Object.getOwnPropertyDescriptor,u=(e,t,i,r)=>{for(var a=r>1?void 0:r?He(t,i):t,s=e.length-1,n;s>=0;s--)(n=e[s])&&(a=(r?n(t,i,a):n(a))||a);return r&&a&&Ue(t,i,a),a},I=globalThis,re=I.ShadowRoot&&(I.ShadyCSS===void 0||I.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,ae=Symbol(),ce=new WeakMap,Ae=class{constructor(e,t,i){if(this._$cssResult$=!0,i!==ae)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(re&&e===void 0){let i=t!==void 0&&t.length===1;i&&(e=ce.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),i&&ce.set(t,e))}return e}toString(){return this.cssText}},Ne=e=>new Ae(typeof e=="string"?e:e+"",void 0,ae),B=(e,...t)=>{let i=e.length===1?e[0]:t.reduce((r,a,s)=>r+(n=>{if(n._$cssResult$===!0)return n.cssText;if(typeof n=="number")return n;throw Error("Value passed to 'css' function must be a 'css' function result: "+n+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(a)+e[s+1],e[0]);return new Ae(i,e,ae)},Re=(e,t)=>{if(re)e.adoptedStyleSheets=t.map(i=>i instanceof CSSStyleSheet?i:i.styleSheet);else for(let i of t){let r=document.createElement("style"),a=I.litNonce;a!==void 0&&r.setAttribute("nonce",a),r.textContent=i.cssText,e.appendChild(r)}},de=re?e=>e:e=>e instanceof CSSStyleSheet?(t=>{let i="";for(let r of t.cssRules)i+=r.cssText;return Ne(i)})(e):e,{is:Le,defineProperty:je,getOwnPropertyDescriptor:Fe,getOwnPropertyNames:Ie,getOwnPropertySymbols:qe,getPrototypeOf:We}=Object,V=globalThis,he=V.trustedTypes,Ve=he?he.emptyScript:"",Ke=V.reactiveElementPolyfillSupport,H=(e,t)=>e,q={toAttribute(e,t){switch(t){case Boolean:e=e?Ve:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let i=e;switch(t){case Boolean:i=e!==null;break;case Number:i=e===null?null:Number(e);break;case Object:case Array:try{i=JSON.parse(e)}catch{i=null}}return i}},se=(e,t)=>!Le(e,t),pe={attribute:!0,type:String,converter:q,reflect:!1,useDefault:!1,hasChanged:se};Symbol.metadata??=Symbol("metadata"),V.litPropertyMetadata??=new WeakMap;var T=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=pe){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let i=Symbol(),r=this.getPropertyDescriptor(e,i,t);r!==void 0&&je(this.prototype,e,r)}}static getPropertyDescriptor(e,t,i){let{get:r,set:a}=Fe(this.prototype,e)??{get(){return this[t]},set(s){this[t]=s}};return{get:r,set(s){let n=r?.call(this);a?.call(this,s),this.requestUpdate(e,n,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??pe}static _$Ei(){if(this.hasOwnProperty(H("elementProperties")))return;let e=We(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(H("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(H("properties"))){let t=this.properties,i=[...Ie(t),...qe(t)];for(let r of i)this.createProperty(r,t[r])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[i,r]of t)this.elementProperties.set(i,r)}this._$Eh=new Map;for(let[t,i]of this.elementProperties){let r=this._$Eu(t,i);r!==void 0&&this._$Eh.set(r,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let i=new Set(e.flat(1/0).reverse());for(let r of i)t.unshift(de(r))}else e!==void 0&&t.push(de(e));return t}static _$Eu(e,t){let i=t.attribute;return i===!1?void 0:typeof i=="string"?i:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let i of t.keys())this.hasOwnProperty(i)&&(e.set(i,this[i]),delete this[i]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Re(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,i){this._$AK(e,i)}_$ET(e,t){let i=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,i);if(r!==void 0&&i.reflect===!0){let a=(i.converter?.toAttribute!==void 0?i.converter:q).toAttribute(t,i.type);this._$Em=e,a==null?this.removeAttribute(r):this.setAttribute(r,a),this._$Em=null}}_$AK(e,t){let i=this.constructor,r=i._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let a=i.getPropertyOptions(r),s=typeof a.converter=="function"?{fromAttribute:a.converter}:a.converter?.fromAttribute!==void 0?a.converter:q;this._$Em=r;let n=s.fromAttribute(t,a.type);this[r]=n??this._$Ej?.get(r)??n,this._$Em=null}}requestUpdate(e,t,i,r=!1,a){if(e!==void 0){let s=this.constructor;if(r===!1&&(a=this[e]),i??=s.getPropertyOptions(e),!((i.hasChanged??se)(a,t)||i.useDefault&&i.reflect&&a===this._$Ej?.get(e)&&!this.hasAttribute(s._$Eu(e,i))))return;this.C(e,t,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:i,reflect:r,wrapped:a},s){i&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,s??t??this[e]),a!==!0||s!==void 0)||(this._$AL.has(e)||(this.hasUpdated||i||(t=void 0),this._$AL.set(e,t)),r===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[r,a]of this._$Ep)this[r]=a;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[r,a]of i){let{wrapped:s}=a,n=this[r];s!==!0||this._$AL.has(r)||n===void 0||this.C(r,void 0,a,n)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(t)):this._$EM()}catch(i){throw e=!1,this._$EM(),i}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};T.elementStyles=[],T.shadowRootOptions={mode:"open"},T[H("elementProperties")]=new Map,T[H("finalized")]=new Map,Ke?.({ReactiveElement:T}),(V.reactiveElementVersions??=[]).push("2.1.2");var ne=globalThis,ge=e=>e,W=ne.trustedTypes,fe=W?W.createPolicy("lit-html",{createHTML:e=>e}):void 0,ke="$lit$",k=`lit$${Math.random().toFixed(9).slice(2)}$`,Ce="?"+k,Ge=`<${Ce}>`,D=document,N=()=>D.createComment(""),R=e=>e===null||typeof e!="object"&&typeof e!="function",oe=Array.isArray,Ze=e=>oe(e)||typeof e?.[Symbol.iterator]=="function",Z=`[ 	
\f\r]`,U=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,_e=/-->/g,ve=/>/g,C=RegExp(`>|${Z}(?:([^\\s"'>=/]+)(${Z}*=${Z}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),me=/'/g,be=/"/g,Se=/^(?:script|style|textarea|title)$/i,Ye=e=>(t,...i)=>({_$litType$:e,strings:t,values:i}),l=Ye(1),M=Symbol.for("lit-noChange"),d=Symbol.for("lit-nothing"),ye=new WeakMap,S=D.createTreeWalker(D,129);function De(e,t){if(!oe(e)||!e.hasOwnProperty("raw"))throw Error("invalid template strings array");return fe!==void 0?fe.createHTML(t):t}var Xe=(e,t)=>{let i=e.length-1,r=[],a,s=t===2?"<svg>":t===3?"<math>":"",n=U;for(let o=0;o<i;o++){let c=e[o],b,p,h=-1,v=0;for(;v<c.length&&(n.lastIndex=v,p=n.exec(c),p!==null);)v=n.lastIndex,n===U?p[1]==="!--"?n=_e:p[1]!==void 0?n=ve:p[2]!==void 0?(Se.test(p[2])&&(a=RegExp("</"+p[2],"g")),n=C):p[3]!==void 0&&(n=C):n===C?p[0]===">"?(n=a??U,h=-1):p[1]===void 0?h=-2:(h=n.lastIndex-p[2].length,b=p[1],n=p[3]===void 0?C:p[3]==='"'?be:me):n===be||n===me?n=C:n===_e||n===ve?n=U:(n=C,a=void 0);let y=n===C&&e[o+1].startsWith("/>")?" ":"";s+=n===U?c+Ge:h>=0?(r.push(b),c.slice(0,h)+ke+c.slice(h)+k+y):c+k+(h===-2?o:y)}return[De(e,s+(e[i]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),r]},X=class Me{constructor({strings:t,_$litType$:i},r){let a;this.parts=[];let s=0,n=0,o=t.length-1,c=this.parts,[b,p]=Xe(t,i);if(this.el=Me.createElement(b,r),S.currentNode=this.el.content,i===2||i===3){let h=this.el.content.firstChild;h.replaceWith(...h.childNodes)}for(;(a=S.nextNode())!==null&&c.length<o;){if(a.nodeType===1){if(a.hasAttributes())for(let h of a.getAttributeNames())if(h.endsWith(ke)){let v=p[n++],y=a.getAttribute(h).split(k),L=/([.?@])?(.*)/.exec(v);c.push({type:1,index:s,name:L[2],strings:y,ctor:L[1]==="."?Qe:L[1]==="?"?et:L[1]==="@"?tt:K}),a.removeAttribute(h)}else h.startsWith(k)&&(c.push({type:6,index:s}),a.removeAttribute(h));if(Se.test(a.tagName)){let h=a.textContent.split(k),v=h.length-1;if(v>0){a.textContent=W?W.emptyScript:"";for(let y=0;y<v;y++)a.append(h[y],N()),S.nextNode(),c.push({type:2,index:++s});a.append(h[v],N())}}}else if(a.nodeType===8)if(a.data===Ce)c.push({type:2,index:s});else{let h=-1;for(;(h=a.data.indexOf(k,h+1))!==-1;)c.push({type:7,index:s}),h+=k.length-1}s++}}static createElement(t,i){let r=D.createElement("template");return r.innerHTML=t,r}};function z(e,t,i=e,r){if(t===M)return t;let a=r!==void 0?i._$Co?.[r]:i._$Cl,s=R(t)?void 0:t._$litDirective$;return a?.constructor!==s&&(a?._$AO?.(!1),s===void 0?a=void 0:(a=new s(e),a._$AT(e,i,r)),r!==void 0?(i._$Co??=[])[r]=a:i._$Cl=a),a!==void 0&&(t=z(e,a._$AS(e,t.values),a,r)),t}var Je=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:i}=this._$AD,r=(e?.creationScope??D).importNode(t,!0);S.currentNode=r;let a=S.nextNode(),s=0,n=0,o=i[0];for(;o!==void 0;){if(s===o.index){let c;o.type===2?c=new le(a,a.nextSibling,this,e):o.type===1?c=new o.ctor(a,o.name,o.strings,this,e):o.type===6&&(c=new it(a,this,e)),this._$AV.push(c),o=i[++n]}s!==o?.index&&(a=S.nextNode(),s++)}return S.currentNode=D,r}p(e){let t=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(e,i,t),t+=i.strings.length-2):i._$AI(e[t])),t++}},le=class Be{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,i,r,a){this.type=2,this._$AH=d,this._$AN=void 0,this._$AA=t,this._$AB=i,this._$AM=r,this.options=a,this._$Cv=a?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,i=this._$AM;return i!==void 0&&t?.nodeType===11&&(t=i.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,i=this){t=z(this,t,i),R(t)?t===d||t==null||t===""?(this._$AH!==d&&this._$AR(),this._$AH=d):t!==this._$AH&&t!==M&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):Ze(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==d&&R(this._$AH)?this._$AA.nextSibling.data=t:this.T(D.createTextNode(t)),this._$AH=t}$(t){let{values:i,_$litType$:r}=t,a=typeof r=="number"?this._$AC(t):(r.el===void 0&&(r.el=X.createElement(De(r.h,r.h[0]),this.options)),r);if(this._$AH?._$AD===a)this._$AH.p(i);else{let s=new Je(a,this),n=s.u(this.options);s.p(i),this.T(n),this._$AH=s}}_$AC(t){let i=ye.get(t.strings);return i===void 0&&ye.set(t.strings,i=new X(t)),i}k(t){oe(this._$AH)||(this._$AH=[],this._$AR());let i=this._$AH,r,a=0;for(let s of t)a===i.length?i.push(r=new Be(this.O(N()),this.O(N()),this,this.options)):r=i[a],r._$AI(s),a++;a<i.length&&(this._$AR(r&&r._$AB.nextSibling,a),i.length=a)}_$AR(t=this._$AA.nextSibling,i){for(this._$AP?.(!1,!0,i);t!==this._$AB;){let r=ge(t).nextSibling;ge(t).remove(),t=r}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},K=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,i,r,a){this.type=1,this._$AH=d,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=a,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=d}_$AI(e,t=this,i,r){let a=this.strings,s=!1;if(a===void 0)e=z(this,e,t,0),s=!R(e)||e!==this._$AH&&e!==M,s&&(this._$AH=e);else{let n=e,o,c;for(e=a[0],o=0;o<a.length-1;o++)c=z(this,n[i+o],t,o),c===M&&(c=this._$AH[o]),s||=!R(c)||c!==this._$AH[o],c===d?e=d:e!==d&&(e+=(c??"")+a[o+1]),this._$AH[o]=c}s&&!r&&this.j(e)}j(e){e===d?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},Qe=class extends K{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===d?void 0:e}},et=class extends K{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==d)}},tt=class extends K{constructor(e,t,i,r,a){super(e,t,i,r,a),this.type=5}_$AI(e,t=this){if((e=z(this,e,t,0)??d)===M)return;let i=this._$AH,r=e===d&&i!==d||e.capture!==i.capture||e.once!==i.once||e.passive!==i.passive,a=e!==d&&(i===d||r);r&&this.element.removeEventListener(this.name,this,i),a&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},it=class{constructor(e,t,i){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(e){z(this,e)}},rt=ne.litHtmlPolyfillSupport;rt?.(X,le),(ne.litHtmlVersions??=[]).push("3.3.3");var at=(e,t,i)=>{let r=i?.renderBefore??t,a=r._$litPart$;if(a===void 0){let s=i?.renderBefore??null;r._$litPart$=a=new le(t.insertBefore(N(),s),s,void 0,i??{})}return a._$AI(e),a},ue=globalThis,E=class extends T{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=at(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return M}};E._$litElement$=!0,E.finalized=!0,ue.litElementHydrateSupport?.({LitElement:E});var st=ue.litElementPolyfillSupport;st?.({LitElement:E});(ue.litElementVersions??=[]).push("4.2.2");var P=e=>(t,i)=>{i!==void 0?i.addInitializer(()=>{customElements.define(e,t)}):customElements.define(e,t)},nt={attribute:!0,type:String,converter:q,reflect:!1,hasChanged:se},ot=(e=nt,t,i)=>{let{kind:r,metadata:a}=i,s=globalThis.litPropertyMetadata.get(a);if(s===void 0&&globalThis.litPropertyMetadata.set(a,s=new Map),r==="setter"&&((e=Object.create(e)).wrapped=!0),s.set(i.name,e),r==="accessor"){let{name:n}=i;return{set(o){let c=t.get.call(this);t.set.call(this,o),this.requestUpdate(n,c,e,!0,o)},init(o){return o!==void 0&&this.C(n,void 0,e,o),o}}}if(r==="setter"){let{name:n}=i;return function(o){let c=this[n];t.call(this,o),this.requestUpdate(n,c,e,!0,o)}}throw Error("Unsupported decorator location: "+r)};function g(e){return(t,i)=>typeof i=="object"?ot(e,t,i):((r,a,s)=>{let n=a.hasOwnProperty(s);return a.constructor.createProperty(s,r),n?Object.getOwnPropertyDescriptor(a,s):void 0})(e,t,i)}function f(e){return g({...e,state:!0,attribute:!1})}var lt={CHILD:2},ut=e=>(...t)=>({_$litDirective$:e,values:t}),ct=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,i){this._$Ct=e,this._$AM=t,this._$Ci=i}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}},J=class extends ct{constructor(e){if(super(e),this.it=d,e.type!==lt.CHILD)throw Error(this.constructor.directiveName+"() can only be used in child bindings")}render(e){if(e===d||e==null)return this._t=void 0,this.it=e;if(e===M)return e;if(typeof e!="string")throw Error(this.constructor.directiveName+"() called with a non-string value");if(e===this.it)return this._t;this.it=e;let t=[e];return t.raw=t,this._t={_$litType$:this.constructor.resultType,strings:t,values:[]}}};J.directiveName="unsafeHTML",J.resultType=1;var Q=class extends J{};Q.directiveName="unsafeSVG",Q.resultType=2;var dt=ut(Q),ht={"key-round":'<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',lock:'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',"lock-open":'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',phone:'<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',"phone-off":'<path d="M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272"/><path d="M22 2 2 22"/><path d="M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473"/>',mic:'<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',"mic-off":'<path d="M12 19v3"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M16.95 16.95A7 7 0 0 1 5 12v-2"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="m2 2 20 20"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>',"volume-2":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',"volume-x":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',timer:'<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',"refresh-cw":'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',"door-open":'<path d="M11 20H2"/><path d="M11 4.562v16.157a1 1 0 0 0 1.242.97L19 20V5.562a2 2 0 0 0-1.515-1.94l-4-1A2 2 0 0 0 11 4.561z"/><path d="M11 4H8a2 2 0 0 0-2 2v14"/><path d="M14 12h.01"/><path d="M22 20h-3"/>',"video-off":'<path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/>',"wifi-off":'<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',"circle-check":'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',"chevron-right":'<path d="m9 18 6-6-6-6"/>',"bell-ring":'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M22 8c0-2.3-.8-4.3-2-6"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/>',"loader-circle":'<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',"door-closed":'<path d="M10 12h.01"/><path d="M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14"/><path d="M2 20h20"/>'},j=class extends E{constructor(){super(...arguments),this.name=""}render(){let e=ht[this.name]??"";return l`<svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >${dt(e)}</svg>`}};j.styles=B`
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
  `,u([g()],j.prototype,"name",2),j=u([P("eg-icon")],j);function Oe(e){return(e?.locale?.language??e?.language??"").toLowerCase().startsWith("en")?"en":"ru"}var Te={status:{ringing:"Входящий вызов",connecting:"Соединение…",active:"Разговор",ended:"Вызов завершён",error:"Ошибка вызова"},compact:{call:"Вызов",talk:"Разговор",connecting:"Соединение…",ended:"Завершён",error:"Ошибка вызова"},nameFallback:"Домофон",minimize:"Свернуть",idle:{title:"Нет активного вызова",sub:"Видео появится при звонке в домофон"},action:{accept:"Принять",reject:"Отклонить",cancel:"Отменить",connecting:"Соединяем…",hangup:"Завершить",retry:"Повторить",close:"Закрыть",sound:"Звук",soundOff:"Звук выкл.",mic:"Микрофон",micNoAccess:"Нет доступа",micOn:"Включить микрофон",micOff:"Выключить микрофон"},micBanner:{no_https:{title:"Микрофон недоступен",sub:"Откройте Home Assistant по HTTPS, чтобы говорить в домофон."},denied:{title:"Доступ к микрофону запрещён",sub:"Разрешите микрофон для этого сайта в настройках браузера.",cta:"Повторить"},prompt:{title:"Нужен доступ к микрофону",sub:"Нажмите «Разрешить», чтобы вас было слышно.",cta:"Разрешить"}},stage:{cameraOff:{title:"Видео недоступно",sub:"Аудиовызов продолжается"},connectionLost:{title:"Соединение прервано",sub:"Пробуем восстановить…"},soundOffChip:"Звук выкл.",unmuteAria:"Включить звук",unmuteCta:"Нажмите, чтобы включить звук"},video:{noVideo:"Нет активного видео",cameraUnavailable:"Камера недоступна",loading:"Загрузка видео…",playerUnavailable:"Видеоплеер недоступен — обновите HA или установите advanced-camera-card"},open:{labelDefault:"Открыть дверь",opened:"Открыто",opening:"Открываю…",slide:"Открыть",hold:"Удерживайте, чтобы открыть",captionOpened:"Дверь открыта",captionError:"Не удалось открыть · Повторить",captionSlideHint:"Сдвиньте, чтобы открыть дверь",holdAriaSuffix:"— удерживайте"}},pt={status:{ringing:"Incoming call",connecting:"Connecting…",active:"In call",ended:"Call ended",error:"Call error"},compact:{call:"Call",talk:"In call",connecting:"Connecting…",ended:"Ended",error:"Call error"},nameFallback:"Intercom",minimize:"Minimize",idle:{title:"No active call",sub:"Video appears when someone calls"},action:{accept:"Answer",reject:"Decline",cancel:"Cancel",connecting:"Connecting…",hangup:"Hang up",retry:"Retry",close:"Close",sound:"Sound",soundOff:"Sound off",mic:"Mic",micNoAccess:"No access",micOn:"Turn microphone on",micOff:"Turn microphone off"},micBanner:{no_https:{title:"Microphone unavailable",sub:"Open Home Assistant over HTTPS to talk to the intercom."},denied:{title:"Microphone blocked",sub:"Allow the microphone for this site in your browser settings.",cta:"Retry"},prompt:{title:"Microphone access needed",sub:"Tap “Allow” so you can be heard.",cta:"Allow"}},stage:{cameraOff:{title:"Video unavailable",sub:"Audio call continues"},connectionLost:{title:"Connection lost",sub:"Trying to reconnect…"},soundOffChip:"Sound off",unmuteAria:"Turn sound on",unmuteCta:"Tap to turn on sound"},video:{noVideo:"No active video",cameraUnavailable:"Camera unavailable",loading:"Loading video…",playerUnavailable:"Video player unavailable — update HA or install advanced-camera-card"},open:{labelDefault:"Open door",opened:"Opened",opening:"Opening…",slide:"Open",hold:"Hold to open",captionOpened:"Door opened",captionError:"Couldn’t open · Retry",captionSlideHint:"Slide to open the door",holdAriaSuffix:"— hold"}},gt={ru:Te,en:pt};function _(e){return gt[e]??Te}var ft={ru:{title:"События",event:{call_accepted:"Домофон: принят звонок",call_missed:"Домофон: пропущен звонок"},empty:"Событий пока нет",unavailable:"Не удалось загрузить историю",retry:"Повторить",refresh:"Обновить",more:"Показать ещё",loading:"Загрузка истории…",devices:"Устройства",allDevices:"Все устройства"},en:{title:"Events",event:{call_accepted:"Intercom: answered call",call_missed:"Intercom: missed call"},empty:"No events yet",unavailable:"Unable to load history",retry:"Retry",refresh:"Refresh",more:"Show more",loading:"Loading history…",devices:"Devices",allDevices:"All devices"}};function ee(e){return typeof e=="object"&&e!==null&&!Array.isArray(e)}function _t(e){return e==="call_accepted"||e==="call_missed"}function vt(e){let t=ee(e)?e:{},i=typeof t.entity_id=="string"?t.entity_id:"",r=typeof t.source_name=="string"?t.source_name:"",a=(Array.isArray(t.events)?t.events:[]).flatMap(s=>{if(!ee(s)||typeof s.event_id!="string"||s.event_id.length===0||!_t(s.event_type)||typeof s.occurred_at!="number"||!Number.isFinite(s.occurred_at))return[];let n=typeof s.place_id=="string"?s.place_id:"",o=typeof s.source_id=="string"?s.source_id:"",c=typeof s.source_name=="string"&&s.source_name?s.source_name:r;return[{event_id:s.event_id,event_type:s.event_type,occurred_at:s.occurred_at,feed_id:i,feed_name:r,source_key:n&&o?`${i}:${n}:${o}`:i,source_name:c}]});return{entity_id:i,source_name:r,events:a,page:Number.isInteger(t.page)&&Number(t.page)>=0?Number(t.page):0,last:t.last===!0}}async function mt(e,t,i){let r=await e.callWS({type:"elektronny_gorod/history",entity_id:t,page:i}),a=vt(r);if(a.entity_id!==t)throw new Error("History response entity does not match the request");return a}function te(e,t){let i=new Map;for(let r of[...e,...t])i.set(`${r.feed_id}:${r.event_id}`,r);return[...i.values()].sort((r,a)=>a.occurred_at-r.occurred_at)}function bt(e,t,i){let r=new Set(i);return te(e.filter(a=>!r.has(a.feed_id)),t)}function xe(e,t=!1){let i=new Map;for(let r of e){let a=r.source_name||r.feed_name,s=t&&r.feed_name&&r.feed_name!==a?`${a} · ${r.feed_name}`:a;r.source_key&&s&&i.set(r.source_key,{key:r.source_key,label:s})}return[...i.values()].sort((r,a)=>r.label.localeCompare(a.label,"ru"))}function yt(e,t){return t?e.filter(i=>i.source_key===t):[...e]}function xt(e,t,i){return e.flatMap(r=>{if(i)return[{entityId:r,page:0}];let a=t.get(r);return a?.last?[]:[{entityId:r,page:a?a.page+1:0}]})}function $t(e,t,i){let r=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:i}),a=new Intl.DateTimeFormat(t==="en"?"en-US":"ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:i}),s=new Map;for(let n of[...e].sort((o,c)=>c.occurred_at-o.occurred_at)){let o=new Date(n.occurred_at*1e3),c=r.format(o),b=s.get(c)??{key:c,label:a.format(o),events:[]};b.events.push(n),s.set(c,b)}return[...s.values()]}function wt(e,t,i){return new Intl.DateTimeFormat(t==="en"?"en-US":"ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:i}).format(new Date(e*1e3))}function Et(e){if(!ee(e))throw new Error("eg-event-history-card: укажите 'entity' или 'entities'");let t=[...typeof e.entity=="string"&&e.entity?[e.entity]:[],...Array.isArray(e.entities)?e.entities:[]],i=[...new Set(t)];if(!i.length)throw new Error("eg-event-history-card: укажите 'entity' или 'entities'");if(i.some(r=>typeof r!="string"||!r.startsWith("event.")))throw new Error("eg-event-history-card: все 'entity' должны быть event-сущностями");return{entities:i,...typeof e.title=="string"&&e.title?{title:e.title}:{}}}function Y(e){return ft[e]}var G=B`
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
`,At={idle:"var(--eg-text-2)",ringing:"var(--eg-warning)",connecting:"var(--eg-primary)",active:"var(--eg-success)",ended:"var(--eg-text-2)",error:"var(--eg-error)"};function $e(e){return At[e]??"var(--eg-text-2)"}var kt=[G,B`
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
  `],$=class extends E{constructor(){super(...arguments),this._events=[],this._selectedSource="",this._loading=!1,this._loaded=!1,this._error="",this._loadedEntitiesKey="",this._feedStates=new Map,this._refresh=()=>{this._loading||this._loadPages(!0)},this._more=()=>{!this._loading&&!this._allLast&&this._loadPages(!1)}}setConfig(e){this._config=Et(e)}getCardSize(){return 5}static getStubConfig(){return{entities:["event.account_123456_place_7890_event_history"]}}updated(e){if(!e.has("hass")&&!e.has("_config"))return;let t=this._config?.entities,i=t?.join("\0")??"";!this.hass||!t?.length||i===this._loadedEntitiesKey||(this._loadedEntitiesKey=i,this._events=[],this._selectedSource="",this._feedStates=new Map,this._loaded=!1,this._loadPages(!0))}get _lang(){return Oe(this.hass)}get _allLast(){let e=this._config?.entities??[];return e.length>0&&e.every(t=>this._feedStates.get(t)?.last===!0)}async _loadPages(e){let t=this.hass,i=this._config?.entities;if(!t||!i?.length)return;let r=i.join("\0"),a=xt(i,this._feedStates,e);if(a.length){this._loading=!0,this._error="";try{let s=await Promise.allSettled(a.map(({entityId:p,page:h})=>mt(t,p,h)));if(this._loadedEntitiesKey!==r)return;let n=[],o=!1,c=!1,b=[];if(s.forEach((p,h)=>{if(p.status==="rejected"){o=!0;return}c=!0,n=te(n,p.value.events);let v=a[h]?.entityId;v&&(b.push(v),this._feedStates.set(v,{page:p.value.page,last:p.value.last}))}),c){this._events=e?bt(this._events,n,b):te(this._events,n);let p=xe(this._events,i.length>1);this._selectedSource&&!p.some(h=>h.key===this._selectedSource)&&(this._selectedSource="")}o&&(this._error=Y(this._lang).unavailable),this._loaded=!0}catch{this._loadedEntitiesKey===r&&(this._error=Y(this._lang).unavailable)}finally{this._loadedEntitiesKey===r&&(this._loading=!1,this._loaded=!0)}}}render(){let e=Y(this._lang),t=xe(this._events,(this._config?.entities.length??0)>1),i=yt(this._events,this._selectedSource),r=$t(i,this._lang);return l`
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
          ${t.length>1?this._renderFilters(t,e):d}
          ${this._renderBody(r,e,t)}
          ${this._loaded&&this._error?l`<p class="inline-error" role="alert">${this._error}</p>`:d}
          ${this._loaded&&!this._allLast?l`<footer><button class="more" ?disabled=${this._loading} @click=${this._more}>
                ${this._loading?e.loading:e.more}
              </button></footer>`:d}
        </div>
      </ha-card>
    `}_renderBody(e,t,i){return!this._loaded&&this._loading?l`<div class="state" role="status" aria-label=${t.loading}>
        <div class="skeleton"><div class="skeleton-line"></div><div class="skeleton-line"></div></div>
      </div>`:!this._events.length&&this._error?l`<div class="state error" role="alert">
        <span>${this._error}</span>
        <button class="retry" @click=${this._refresh}>${t.retry}</button>
      </div>`:e.length?l`${e.map(r=>l`
      <section aria-labelledby="day-${r.key}">
        <h3 id="day-${r.key}">${r.label}</h3>
        <ul class="events">
          ${r.events.map(a=>this._renderEvent(a,t,i))}
        </ul>
      </section>
    `)}`:l`<div class="state">${t.empty}</div>`}_renderEvent(e,t,i){let r=e.event_type==="call_missed",a=new Date(e.occurred_at*1e3),s=i.find(n=>n.key===e.source_key)?.label??e.source_name;return l`<li class="event ${r?"missed":"accepted"}">
      <span class="event-icon"><eg-icon name=${r?"phone-off":"phone"}></eg-icon></span>
      <span class="event-copy">
        <span class="event-title">${t.event[e.event_type]}</span>
        ${s?l`<span class="source">${s}</span>`:d}
      </span>
      <time datetime=${a.toISOString()}>${wt(e.occurred_at,this._lang)}</time>
    </li>`}_renderFilters(e,t){return l`<div class="filters" aria-label=${t.devices}>
      <button
        class="chip ${this._selectedSource?"":"active"}"
        aria-pressed=${this._selectedSource?"false":"true"}
        @click=${()=>{this._selectedSource=""}}
      >${t.allDevices}</button>
      ${e.map(i=>l`<button
        class="chip ${this._selectedSource===i.key?"active":""}"
        aria-pressed=${this._selectedSource===i.key?"true":"false"}
        @click=${()=>{this._selectedSource=i.key}}
      >${i.label}</button>`)}
    </div>`}};$.styles=kt,u([g({attribute:!1})],$.prototype,"hass",2),u([f()],$.prototype,"_config",2),u([f()],$.prototype,"_events",2),u([f()],$.prototype,"_selectedSource",2),u([f()],$.prototype,"_loading",2),u([f()],$.prototype,"_loaded",2),u([f()],$.prototype,"_error",2),$=u([P("eg-event-history-card")],$);var Ct=new Set(["idle","ringing","connecting","active","ended","error"]);function St(e){return e&&Ct.has(e)?e:"idle"}var O={visible:!1,video:"none",actions:[],showOpen:!1,showTimer:!1,showAnswerWindow:!1,busy:!1,isError:!1};function Dt(e){switch(e){case"ringing":return{...O,visible:!0,video:"doorbell",actions:["reject","accept"],showOpen:!0,showAnswerWindow:!0};case"connecting":return{...O,visible:!0,video:"doorbell",actions:["cancel","connecting"],showOpen:!0,busy:!0};case"active":return{...O,visible:!0,video:"call",actions:["mic","sound","hangup"],showOpen:!0,showTimer:!0};case"error":return{...O,visible:!0,video:"none",actions:["retry","hangup"],showOpen:!0,isError:!0};case"ended":return{...O,visible:!0,video:"call",actions:["close"],showOpen:!0};default:return{...O}}}function Mt(e,t){if(e==="call")return t.camera;if(e==="doorbell")return t.doorbell_camera??t.camera}var A=class extends E{constructor(){super(...arguments),this.muted=!1,this.uiLang="ru",this._provider="pending"}connectedCallback(){super.connectedCallback(),this._resolveProvider()}async _resolveProvider(){if(customElements.get("ha-camera-stream")){this._provider="ha";return}try{await window.loadCardHelpers?.()}catch{}customElements.get("ha-camera-stream")?this._provider="ha":customElements.get("webrtc-camera")?this._provider="webrtc":this._provider="none"}updated(e){this._provider==="webrtc"&&this._syncWebrtc(e)}_syncWebrtc(e){let t=this.renderRoot.querySelector("#webrtc-host");if(!(!t||!this.entity||!this.hass))if(e.has("entity")||e.has("_provider")||e.has("muted")||!this._webrtcEl){t.replaceChildren();let i=document.createElement("webrtc-camera");i.setConfig({entity:this.entity,muted:this.muted}),i.hass=this.hass,t.appendChild(i),this._webrtcEl=i}else this._webrtcEl.hass=this.hass}render(){let e=_(this.uiLang).video;if(!this.entity||!this.hass)return this._frame("video-off",e.noVideo);let t=this.hass.states[this.entity];if(!t)return this._frame("video-off",e.cameraUnavailable);switch(this._provider){case"pending":return this._frame("video-off",e.loading);case"ha":return l`
          <ha-camera-stream
            .hass=${this.hass}
            .stateObj=${t}
            .muted=${this.muted}
          ></ha-camera-stream>
        `;case"webrtc":return l`<div id="webrtc-host"></div>`;default:return this._frame("video-off",e.playerUnavailable)}}_frame(e,t){return l`
      <div class="frame" role="img" aria-label=${t}>
        <eg-icon name=${e}></eg-icon>
        <span>${t}</span>
      </div>
      ${d}
    `}};A.styles=B`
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
  `,u([g({attribute:!1})],A.prototype,"hass",2),u([g()],A.prototype,"entity",2),u([g({type:Boolean})],A.prototype,"muted",2),u([g()],A.prototype,"uiLang",2),u([f()],A.prototype,"_provider",2),A=u([P("eg-call-video")],A);function Bt(e){switch(e){case"camera_off":return"placeholder-camera";case"connection_lost":return"placeholder-connection";case"ended":return"video-dimmed";default:return"video"}}var x=class extends E{constructor(){super(...arguments),this.muted=!1,this.live=!1,this.soundOff=!1,this.stageState="live",this.audioBlocked=!1,this.uiLang="ru",this._unmute=()=>{this.dispatchEvent(new CustomEvent("unmute",{bubbles:!0,composed:!0}))}}render(){let e=_(this.uiLang),t=Bt(this.stageState);return t==="placeholder-camera"?this._placeholder("video-off","muted",e.stage.cameraOff.title,e.stage.cameraOff.sub):t==="placeholder-connection"?this._placeholder("wifi-off","err",e.stage.connectionLost.title,e.stage.connectionLost.sub):l`
      <eg-call-video .hass=${this.hass} .uiLang=${this.uiLang} .entity=${this.entity} .muted=${this.muted}></eg-call-video>
      ${t==="video-dimmed"?l`<div class="dim" aria-hidden="true"></div>`:d}
      <div class="top">
        ${this.live?l`<span class="live"><span class="live-dot" aria-hidden="true"></span>LIVE</span>`:d}
        ${this.soundOff?l`<span class="chip"><eg-icon name="volume-x"></eg-icon>${e.stage.soundOffChip}</span>`:d}
      </div>
      ${this.audioBlocked?l`
            <button class="tap" @click=${this._unmute} aria-label=${e.stage.unmuteAria}></button>
            <span class="cta" aria-hidden="true">
              <eg-icon name="volume-x"></eg-icon>${e.stage.unmuteCta}
            </span>
          `:d}
    `}_placeholder(e,t,i,r){return l`
      <div class="fallback ${t}" role="img" aria-label=${i}>
        <eg-icon name=${e}></eg-icon>
        <span class="fb-title">${i}</span>
        <span class="fb-sub">${r}</span>
      </div>
    `}};x.styles=[G,B`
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
    `],u([g({attribute:!1})],x.prototype,"hass",2),u([g()],x.prototype,"entity",2),u([g({type:Boolean})],x.prototype,"muted",2),u([g({type:Boolean})],x.prototype,"live",2),u([g({type:Boolean})],x.prototype,"soundOff",2),u([g()],x.prototype,"stageState",2),u([g({type:Boolean})],x.prototype,"audioBlocked",2),u([g()],x.prototype,"uiLang",2),x=u([P("eg-call-stage")],x);function ze(e){return e<0?0:e>1?1:e}function Ot(e,t,i,r){let a=Math.max(1,i-r);return ze((e-t-r/2)/a)}function Tt(e,t){return ze(e/Math.max(1,t))}var zt=.92,Pt=800,we=68,w=class extends E{constructor(){super(...arguments),this.mode="hold",this.disabled=!1,this.label="",this.uiLang="ru",this.status="idle",this._progress=0,this._arming=!1,this._raf=0,this._holdStart=0,this._trackRect=null,this._knobW=we,this._holdTick=()=>{if(this._progress=Tt(performance.now()-this._holdStart,Pt),this._progress>=1){this._commit();return}this._raf=requestAnimationFrame(this._holdTick)},this._onHoldDown=e=>{this.disabled||(e.target.setPointerCapture?.(e.pointerId),this._arming=!0,this._holdStart=performance.now(),this._raf=requestAnimationFrame(this._holdTick))},this._onHoldUp=()=>{this._progress<1&&this._reset()},this._onSlideDown=e=>{if(this.disabled)return;let t=e.currentTarget.closest(".track");this._trackRect=t?.getBoundingClientRect()??null;let i=t?.querySelector(".knob");this._knobW=i?.getBoundingClientRect().width||we,e.target.setPointerCapture?.(e.pointerId),this._arming=!0},this._onSlideMove=e=>{!this._arming||!this._trackRect||(this._progress=Ot(e.clientX,this._trackRect.left,this._trackRect.width,this._knobW))},this._onSlideUp=()=>{this._progress>=zt?this._commit():this._reset()},this._onTap=()=>{this.disabled||this._fireOpen()}}get _ariaLabel(){return this.label||_(this.uiLang).open.labelDefault}disconnectedCallback(){super.disconnectedCallback(),this._reset()}updated(e){e.has("status")&&(this.status==="idle"||this.status==="error")&&(this._progress=0)}_fireOpen(){this.dispatchEvent(new CustomEvent("open",{bubbles:!0,composed:!0}))}_reset(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=0,this._trackRect=null}_commit(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=1,this._trackRect=null,this._fireOpen()}render(){let e=this.mode==="tap"?this._renderTap():this.mode==="slide"?this._renderSlide():this._renderHold();return l`
      <div class="wrap" style="--eg-prog:${this._vp()}">
        ${e}
        ${this._caption()}
      </div>
    `}_caption(){let e=_(this.uiLang).open,t="",i="";return this.status==="opened"?(t=e.captionOpened,i="st-opened"):this.status==="error"?(t=e.captionError,i="st-error"):this.status==="opening"?t="":this.mode==="slide"&&(t=e.captionSlideHint),l`<span class="caption ${i}">${t||l`&nbsp;`}</span>`}_labelText(){let e=_(this.uiLang).open;return this.status==="opened"?e.opened:this.status==="opening"?e.opening:this.mode==="slide"?e.slide:e.hold}_barIcon(){return this.status==="opening"?"loader-circle":this.status==="opened"?"lock-open":"key-round"}_knobIcon(){return this.status==="opening"?"loader-circle":"key-round"}_vp(){return this.status==="opening"||this.status==="opened"?1:this._progress}_statusClass(){return this.status==="opened"?"st-opened":this.status==="opening"?"st-opening":this.status==="error"?"st-error":""}_renderTap(){return l`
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
    `}};w.styles=[G,B`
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
    `],u([g()],w.prototype,"mode",2),u([g({type:Boolean})],w.prototype,"disabled",2),u([g()],w.prototype,"label",2),u([g()],w.prototype,"uiLang",2),u([g()],w.prototype,"status",2),u([f()],w.prototype,"_progress",2),u([f()],w.prototype,"_arming",2),w=u([P("eg-open-control")],w);function Ut(e,t,i=!1){return!t||e==="denied"?!1:e==="granted"||i}function Ht(e,t,i){return e?t==="denied"?"denied":t==="prompt"&&!i?"prompt":"none":"no_https"}var Pe=class ie{constructor(t,i=()=>{}){this._getConn=t,this._onChange=i,this.active=!1,this.lastError=""}hasGrantedBefore(){try{return typeof localStorage<"u"&&localStorage.getItem(ie._GRANT_KEY)==="1"}catch{return!1}}markGranted(){try{typeof localStorage<"u"&&localStorage.setItem(ie._GRANT_KEY,"1")}catch{}}async queryPermission(){try{return(await navigator.permissions?.query({name:"microphone"}))?.state??"unknown"}catch{return"unknown"}}get secure(){return typeof window<"u"&&window.isSecureContext===!0}async start(){if(this.active)return;let t=this._getConn();if(!t){this._fail("нет связи с Home Assistant");return}if(!navigator.mediaDevices?.getUserMedia){this._fail("микрофон недоступен (нужен HTTPS-origin)");return}try{let i=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!0,noiseSuppression:!0,autoGainControl:!0}}),r=window.AudioContext||window.webkitAudioContext,a=new r,s=a.sampleRate,n=this._sub;(!n||n.sampleRate!==s)&&(n={handlerId:(await t.sendMessagePromise({type:"elektronny_gorod/intercom_uplink",sample_rate:s})).handler_id,sampleRate:s},this._sub=n);let o=n.handlerId,c=t.socket;await a.audioWorklet.addModule(this._workletUrl());let b=new AudioWorkletNode(a,"eg-pcm-int16",{numberOfOutputs:0});b.port.onmessage=h=>{let v=h.data,y=new Uint8Array(1+v.byteLength);y[0]=o,y.set(new Uint8Array(v.buffer),1),c.readyState===1&&c.send(y)};let p=a.createMediaStreamSource(i);p.connect(b),this._ctx={ac:a,stream:i,node:b,src:p},this.active=!0,this.lastError="",this.markGranted(),this._onChange()}catch(i){this._fail(i instanceof Error?i.message:String(i))}}stop(){let t=this._ctx;if(t){try{t.node.port.onmessage=null,t.node.disconnect(),t.src.disconnect()}catch{}try{t.stream.getTracks().forEach(i=>i.stop())}catch{}try{t.ac.close()}catch{}}if(this._ctx=void 0,this.active=!1,this._wUrl){try{URL.revokeObjectURL(this._wUrl)}catch{}this._wUrl=void 0}this._onChange()}_fail(t){this.lastError=t,this.stop()}_workletUrl(){if(this._wUrl)return this._wUrl;let t=`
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
      registerProcessor("eg-pcm-int16", EgPcmInt16);`;return this._wUrl=URL.createObjectURL(new Blob([t],{type:"application/javascript"})),this._wUrl}};Pe._GRANT_KEY="eg-intercom-mic-granted";var Nt=Pe,Rt=new Set(["slide","hold","tap"]);function Lt(e,t){return e&&Rt.has(e)?e:t?"slide":"hold"}function jt(){return typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(pointer: coarse)").matches}var F=new Set(["ringing","connecting","active","error"]),Ft=6e3,It=3e3,Ee=3e4,qt=2500,m=class extends E{constructor(){super(...arguments),this._config={},this._muted=!1,this._audioBlocked=!1,this._micActive=!1,this._micPerm="unknown",this._openStatus="idle",this._now=Date.now(),this._ringingSince=0,this._errDismissed=new Set,this._endedEntity="",this._endedDuration="",this._doorbells=[],this._openAction="hold",this._prevKey="",this._prevPhases=new Map,this._mic=new Nt(()=>this.hass?.connection,()=>{this._micActive=this._mic.active,this.requestUpdate()}),this._clearEnded=()=>{this._endedHide&&(clearTimeout(this._endedHide),this._endedHide=void 0),this._endedEntity="",this.requestUpdate()},this._unmute=()=>{this._muted=!1,this._audioBlocked=!1},this._answer=()=>{this.hass?.callService("elektronny_gorod","answer")},this._hangup=()=>{this.hass?.callService("elektronny_gorod","hangup")},this._toggleMute=()=>{this._muted=!this._muted},this._toggleMic=async()=>{this._mic.active?this._mic.stop():await this._mic.start(),this._micPerm=await this._mic.queryPermission()},this._open=async()=>{let e=this._active?.lock;if(!(!e||!this.hass)){this._openStatus="opening";try{await this.hass.callService("lock","unlock",{entity_id:e}),this._openStatus="opened"}catch{this._openStatus="error"}this._openReset&&clearTimeout(this._openReset),this._openReset=window.setTimeout(()=>{this._openStatus="idle",this.requestUpdate()},It)}},this._dismiss=()=>{this.dispatchEvent(new CustomEvent("eg-dismiss",{bubbles:!0,composed:!0}))},this._retry=()=>{this.hass?.callService("elektronny_gorod","answer")}}setConfig(e){let t=e?.doorbells??(e?.call_state?[{call_state:e.call_state,doorbell_camera:e.doorbell_camera,lock:e.lock,name:e.name,address:e.address}]:[]);if(!t.length||t.some(i=>!i.call_state))throw new Error("eg-intercom-call-card: укажите 'doorbells' (с call_state) или 'call_state'");this._config=e,this._doorbells=t,this._openAction=Lt(e.open_action,jt())}getCardSize(){return 8}static getStubConfig(){return{camera:"",doorbells:[{call_state:"",doorbell_camera:"",lock:""}]}}disconnectedCallback(){super.disconnectedCallback(),this._mic.stop(),this._stopTick(),this._errHide&&clearTimeout(this._errHide),this._openReset&&clearTimeout(this._openReset),this._endedHide&&clearTimeout(this._endedHide)}_phaseOf(e){let t=this.hass?.states[e.call_state]?.state;return St(t)}get _active(){let e=this._doorbells.find(t=>F.has(this._phaseOf(t))&&!this._errDismissed.has(t.call_state));if(e)return e;if(this._endedEntity)return this._doorbells.find(t=>t.call_state===this._endedEntity)}get _phase(){let e=this._active;if(!e)return"idle";let t=this._phaseOf(e);return F.has(t)?t:e.call_state===this._endedEntity?"ended":"idle"}get _intercomName(){let e=this._active;if(e?.name)return e.name;let t=(e?this.hass?.states[e.call_state]?.attributes:void 0)?.intercom_name;return(typeof t=="string"?t.replace(/\s+/g," ").trim():"")||this._config.name||_(this._lang).nameFallback}get _address(){return this._active?.address??this._config.address??""}get _lang(){return Oe(this.hass)}get _startedAtMs(){let e=this._active,t=e?this.hass?.states[e.call_state]?.attributes?.started_at:void 0;if(typeof t!="string")return;let i=Date.parse(t);return Number.isNaN(i)?void 0:i}willUpdate(e){if(!e.has("hass"))return;for(let r of this._doorbells){let a=this._phaseOf(r),s=this._prevPhases.get(r.call_state);this._prevPhases.set(r.call_state,a),this._errDismissed.has(r.call_state)&&a!=="error"&&this._errDismissed.delete(r.call_state),a==="ended"&&s!==void 0&&F.has(s)&&s!=="error"&&this._enterEnded(r),this._endedEntity===r.call_state&&F.has(a)&&this._clearEnded()}let t=this._active,i=t?`${t.call_state}|${this._phase}`:"idle";i!==this._prevKey&&(this._onPhase(this._phase,t),this._prevKey=i)}_enterEnded(e){this._endedDuration=this._durationOf(e),this._endedEntity=e.call_state,this._endedHide&&clearTimeout(this._endedHide),this._endedHide=window.setTimeout(()=>this._clearEnded(),qt)}_durationOf(e){let t=this.hass?.states[e.call_state]?.attributes?.started_at;if(typeof t!="string")return"";let i=Date.parse(t);return Number.isNaN(i)?"":this._mmss(Math.max(0,Math.floor((Date.now()-i)/1e3)))}_onPhase(e,t){e==="active"?this._enterActive():e==="ringing"?(this._ringingSince=Date.now(),this._startTick()):this._exitActive(),e==="error"&&t&&this._scheduleErrDismiss(t.call_state),(e==="idle"||e==="ringing")&&(this._openStatus="idle")}async _enterActive(){this._muted=!1,this._audioBlocked=this._detectAudioBlocked(),this._startTick(),!(this._config.mic===!1||(this._micPerm=await this._mic.queryPermission(),this._phase!=="active"))&&this._config.mic_autostart!==!1&&Ut(this._micPerm,this._mic.secure,this._mic.hasGrantedBefore())&&(await this._mic.start(),this._micPerm=await this._mic.queryPermission())}_detectAudioBlocked(){let e=navigator.userActivation;return e?!e.hasBeenActive:!1}_exitActive(){this._mic.stop(),this._stopTick(),this._audioBlocked=!1}_startTick(){this._stopTick(),this._now=Date.now(),this._tick=window.setInterval(()=>{this._now=Date.now()},1e3)}_stopTick(){this._tick&&(clearInterval(this._tick),this._tick=void 0)}_scheduleErrDismiss(e){this._errHide&&clearTimeout(this._errHide),this._errHide=window.setTimeout(()=>{this._errDismissed=new Set(this._errDismissed).add(e),this.requestUpdate()},Ft)}_timerText(){let e=this._startedAtMs;if(e===void 0)return"";let t=Math.max(0,Math.floor((this._now-e)/1e3));return this._mmss(t)}_mmss(e){let t=String(Math.floor(e/60)).padStart(2,"0"),i=String(e%60).padStart(2,"0");return`${t}:${i}`}_answerWindow(){if(!this._ringingSince)return{text:"",fraction:0};let e=Math.max(0,Ee-(this._now-this._ringingSince)),t=Math.ceil(e/1e3);return{text:`${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`,fraction:e/Ee}}_stageState(e,t,i){if(i==="ended")return"ended";if(e.isError)return"connection_lost";let r=t?this.hass?.states[t]:void 0;return!r||r.state==="unavailable"?"camera_off":"live"}get _micBanner(){return this._config.mic===!1||this._phase!=="active"||this._micActive?"none":Ht(this._mic.secure,this._micPerm,this._mic.hasGrantedBefore())}get _micBlocked(){return!this._mic.secure||this._micPerm==="denied"}render(){let e=this._active;if(!e)return this._renderIdle();let t=this._phase,i=Dt(t),r=Mt(i.video,{camera:this._config.camera,doorbell_camera:e.doorbell_camera});if(this._config.layout==="compact")return this._renderCompact(e,t,i,r);let a=this._stageState(i,r,t);return l`
      <ha-card class="phase-${t}">
        <div class="content">
          ${this._renderHeader()}
          ${this._renderStatus(i,t)}
          <div class="stage">
            <eg-call-stage
              .hass=${this.hass}
              .uiLang=${this._lang}
              .entity=${r}
              .muted=${this._muted||this._audioBlocked}
              .live=${a==="live"}
              .soundOff=${t==="active"&&this._muted&&!this._audioBlocked}
              .stageState=${a}
              .audioBlocked=${this._audioBlocked}
              @unmute=${this._unmute}
            ></eg-call-stage>
          </div>
          <div class="controls">
            ${(()=>{let s=this._micBanner;return s!=="none"?this._renderMicBanner(s):d})()}
            <div class="open-area">
              ${i.showOpen?this._renderOpen():d}
            </div>
            ${this._renderActions(i)}
          </div>
        </div>
      </ha-card>
    `}_renderHeader(){let e=this._address;return l`
      <header>
        <div class="hgroup">
          <span class="name" title=${this._intercomName}>${this._intercomName}</span>
          ${e?l`<span class="addr">${e}</span>`:d}
        </div>
        <button class="close" @click=${this._dismiss} aria-label=${_(this._lang).minimize}>
          <eg-icon name="x"></eg-icon>
        </button>
      </header>
    `}_renderStatus(e,t){let i=e.showTimer&&this._config.timer!=="off",r=e.showAnswerWindow?this._answerWindow():null;return l`
      <div class="statusrow">
        <div class="strow">
          <span class="badge" style="--badge:${$e(t)}">
            <span class="dot" aria-hidden="true"></span>
            <span>${_(this._lang).status[t]??""}</span>
          </span>
          ${r?l`<span class="countdown"><eg-icon name="timer"></eg-icon>${r.text}</span>`:i?l`<span class="timer">${this._timerText()}</span>`:t==="ended"&&this._endedDuration?l`<span class="timer ended-dur">${this._endedDuration}</span>`:d}
        </div>
        ${r?l`<div class="window"><div class="fill" style="width:${r.fraction*100}%"></div></div>`:d}
      </div>
    `}_doorbellNames(){return this._doorbells.map(e=>{let t=this.hass?.states[e.call_state]?.attributes?.intercom_name;return e.name??(typeof t=="string"?t:"")}).filter(Boolean)}_renderIdle(){let e=this._doorbellNames();return l`
      <ha-card class="idle">
        <div class="idle-box" role="status">
          <div class="idle-ico"><eg-icon name="door-closed"></eg-icon></div>
          <div class="idle-title">${this._config.idle_text??_(this._lang).idle.title}</div>
          <div class="idle-sub">${_(this._lang).idle.sub}</div>
          ${e.length?l`<div class="idle-chips">
                ${e.map(t=>l`<span class="chip"><eg-icon name="door-open"></eg-icon>${t}</span>`)}
              </div>`:d}
        </div>
      </ha-card>
    `}_renderCompact(e,t,i,r){let a=this._stageState(i,r,t);return l`
      <ha-card class="compact phase-${t}">
        <div class="cx-thumb">
          ${r?l`<eg-call-video .hass=${this.hass} .entity=${r} .muted=${!0}></eg-call-video>`:d}
          ${a==="live"?l`<span class="cx-live">LIVE</span>`:d}
        </div>
        <div class="cx-info">
          <span class="cx-name" title=${this._intercomName}>${this._intercomName}</span>
          <span class="cx-status" style="--badge:${$e(t)}">
            <span class="cx-dot" aria-hidden="true"></span>
            <span>${this._compactStatus(t)}</span>
          </span>
        </div>
        <div class="cx-btns">
          ${i.showOpen&&e.lock?this._quickBtn("key-round",_(this._lang).open.slide,this._open,"q-open"):d}
          ${i.actions.map(s=>this._quickAction(s))}
        </div>
      </ha-card>
    `}_quickAction(e){let t=_(this._lang).action;switch(e){case"accept":return this._quickBtn("phone",t.accept,this._answer,"q-accept");case"reject":case"cancel":case"hangup":return this._quickBtn("phone-off",t.hangup,this._hangup,"q-reject");case"close":return this._quickBtn("x",t.close,this._clearEnded,"");default:return d}}_quickBtn(e,t,i,r){return l`
      <button class="q-btn ${r}" @click=${i} aria-label=${t}>
        <eg-icon name=${e}></eg-icon>
      </button>
    `}_compactStatus(e){let t=_(this._lang).compact;return e==="ringing"?`${t.call} · ${this._answerWindow().text}`:e==="active"?`${t.talk} · ${this._timerText()}`:e==="connecting"?t.connecting:e==="ended"?this._endedDuration?`${t.ended} · ${this._endedDuration}`:t.ended:e==="error"?t.error:""}_renderMicBanner(e){let t=_(this._lang).micBanner[e];return l`
      <div class="mic-banner" role="alert">
        <eg-icon name="mic-off"></eg-icon>
        <div class="mb-text">
          <span class="mb-title">${t.title}</span>
          <span class="mb-sub">${t.sub}</span>
        </div>
        ${t.cta?l`<button class="mb-btn" @click=${this._toggleMic}>${t.cta}</button>`:d}
      </div>
    `}_renderOpen(){return l`
      <eg-open-control
        .mode=${this._openAction}
        .status=${this._openStatus}
        .uiLang=${this._lang}
        ?disabled=${!this._active?.lock}
        @open=${this._open}
      ></eg-open-control>
    `}_circle(e,t,i,r=""){return l`
      <button class="circle ${r}" @click=${i} aria-label=${t}>
        <span class="ic"><eg-icon name=${e}></eg-icon></span>
        <small>${t}</small>
      </button>
    `}_renderActions(e){return l`<div class="actions">${e.actions.map(t=>this._renderAction(t))}</div>`}_renderAction(e){let t=_(this._lang).action;switch(e){case"accept":return this._circle("phone",t.accept,this._answer,"accept");case"reject":return this._circle("phone-off",t.reject,this._hangup,"reject");case"cancel":return this._circle("phone-off",t.cancel,this._hangup,"reject");case"connecting":return this._spinnerBtn(t.connecting);case"mic":return this._config.mic===!1?d:this._renderMic();case"sound":return this._audioBlocked?this._circle("volume-x",t.soundOff,this._unmute,"warn"):this._circle(this._muted?"volume-x":"volume-2",t.sound,this._toggleMute);case"hangup":return this._circle("phone-off",t.hangup,this._hangup,"reject");case"retry":return this._circle("refresh-cw",t.retry,this._retry,"retry");case"close":return this._circle("x",t.close,this._clearEnded);default:return d}}_spinnerBtn(e){return l`
      <div class="circle spinner-btn" role="status" aria-label=${e} aria-busy="true">
        <span class="ic"><eg-icon class="spin" name="loader-circle"></eg-icon></span>
        <small>${e}</small>
      </div>
    `}_renderMic(){let e=_(this._lang).action;if(this._micBlocked)return this._circle("mic-off",e.micNoAccess,this._toggleMic,"mic-blocked");let t=this._micActive?"mic":"mic-off",i=this._micActive?e.micOff:e.micOn;return l`<button class="circle" @click=${this._toggleMic} aria-label=${i}>
      <span class="ic"><eg-icon name=${t}></eg-icon></span><small>${e.mic}</small>
    </button>`}};m.styles=[G,B`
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
    `],u([g({attribute:!1})],m.prototype,"hass",2),u([f()],m.prototype,"_config",2),u([f()],m.prototype,"_muted",2),u([f()],m.prototype,"_audioBlocked",2),u([f()],m.prototype,"_micActive",2),u([f()],m.prototype,"_micPerm",2),u([f()],m.prototype,"_openStatus",2),u([f()],m.prototype,"_now",2),u([f()],m.prototype,"_ringingSince",2),u([f()],m.prototype,"_errDismissed",2),u([f()],m.prototype,"_endedEntity",2),u([f()],m.prototype,"_endedDuration",2),m=u([P("eg-intercom-call-card")],m);window.customCards=window.customCards||[];window.customCards.push({type:"eg-intercom-call-card",name:"EG Intercom — Call screen / ЭГ Домофон — Экран вызова",description:"Doorbell incoming call & talk: video+audio, open door, accept/hang up, mic — one card for all intercoms. Входящий вызов и разговор с домофоном: видео+звук, открыть дверь, принять/завершить, микрофон.",preview:!1});export{m as EgIntercomCallCard};
