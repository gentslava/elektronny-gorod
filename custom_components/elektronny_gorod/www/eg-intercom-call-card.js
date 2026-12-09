/* eg-intercom-call-card — собранный бандл. Источник: frontend/src/. Не редактировать вручную. */
var Kt=Object.defineProperty;var Yt=Object.getOwnPropertyDescriptor;var d=(n,t,e,i)=>{for(var s=i>1?void 0:i?Yt(t,e):t,r=n.length-1,o;r>=0;r--)(o=n[r])&&(s=(i?o(t,e,s):o(s))||s);return i&&s&&Kt(t,e,s),s};var ce=globalThis,le=ce.ShadowRoot&&(ce.ShadyCSS===void 0||ce.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Se=Symbol(),Ke=new WeakMap,K=class{constructor(t,e,i){if(this._$cssResult$=!0,i!==Se)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o,e=this.t;if(le&&t===void 0){let i=e!==void 0&&e.length===1;i&&(t=Ke.get(e)),t===void 0&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&Ke.set(e,t))}return t}toString(){return this.cssText}},Ye=n=>new K(typeof n=="string"?n:n+"",void 0,Se),x=(n,...t)=>{let e=n.length===1?n[0]:t.reduce((i,s,r)=>i+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(s)+n[r+1],n[0]);return new K(e,n,Se)},Xe=(n,t)=>{if(le)n.adoptedStyleSheets=t.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let e of t){let i=document.createElement("style"),s=ce.litNonce;s!==void 0&&i.setAttribute("nonce",s),i.textContent=e.cssText,n.appendChild(i)}},Ae=le?n=>n:n=>n instanceof CSSStyleSheet?(t=>{let e="";for(let i of t.cssRules)e+=i.cssText;return Ye(e)})(n):n;var{is:Xt,defineProperty:Jt,getOwnPropertyDescriptor:Qt,getOwnPropertyNames:Zt,getOwnPropertySymbols:ei,getPrototypeOf:ti}=Object,de=globalThis,Je=de.trustedTypes,ii=Je?Je.emptyScript:"",ni=de.reactiveElementPolyfillSupport,Y=(n,t)=>n,X={toAttribute(n,t){switch(t){case Boolean:n=n?ii:null;break;case Object:case Array:n=n==null?n:JSON.stringify(n)}return n},fromAttribute(n,t){let e=n;switch(t){case Boolean:e=n!==null;break;case Number:e=n===null?null:Number(n);break;case Object:case Array:try{e=JSON.parse(n)}catch{e=null}}return e}},pe=(n,t)=>!Xt(n,t),Qe={attribute:!0,type:String,converter:X,reflect:!1,useDefault:!1,hasChanged:pe};Symbol.metadata??=Symbol("metadata"),de.litPropertyMetadata??=new WeakMap;var R=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=Qe){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){let i=Symbol(),s=this.getPropertyDescriptor(t,i,e);s!==void 0&&Jt(this.prototype,t,s)}}static getPropertyDescriptor(t,e,i){let{get:s,set:r}=Qt(this.prototype,t)??{get(){return this[e]},set(o){this[e]=o}};return{get:s,set(o){let c=s?.call(this);r?.call(this,o),this.requestUpdate(t,c,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??Qe}static _$Ei(){if(this.hasOwnProperty(Y("elementProperties")))return;let t=ti(this);t.finalize(),t.l!==void 0&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(Y("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(Y("properties"))){let e=this.properties,i=[...Zt(e),...ei(e)];for(let s of i)this.createProperty(s,e[s])}let t=this[Symbol.metadata];if(t!==null){let e=litPropertyMetadata.get(t);if(e!==void 0)for(let[i,s]of e)this.elementProperties.set(i,s)}this._$Eh=new Map;for(let[e,i]of this.elementProperties){let s=this._$Eu(e,i);s!==void 0&&this._$Eh.set(s,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){let e=[];if(Array.isArray(t)){let i=new Set(t.flat(1/0).reverse());for(let s of i)e.unshift(Ae(s))}else t!==void 0&&e.push(Ae(t));return e}static _$Eu(t,e){let i=e.attribute;return i===!1?void 0:typeof i=="string"?i:typeof t=="string"?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),this.renderRoot!==void 0&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){let t=new Map,e=this.constructor.elementProperties;for(let i of e.keys())this.hasOwnProperty(i)&&(t.set(i,this[i]),delete this[i]);t.size>0&&(this._$Ep=t)}createRenderRoot(){let t=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Xe(t,this.constructor.elementStyles),t}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$ET(t,e){let i=this.constructor.elementProperties.get(t),s=this.constructor._$Eu(t,i);if(s!==void 0&&i.reflect===!0){let r=(i.converter?.toAttribute!==void 0?i.converter:X).toAttribute(e,i.type);this._$Em=t,r==null?this.removeAttribute(s):this.setAttribute(s,r),this._$Em=null}}_$AK(t,e){let i=this.constructor,s=i._$Eh.get(t);if(s!==void 0&&this._$Em!==s){let r=i.getPropertyOptions(s),o=typeof r.converter=="function"?{fromAttribute:r.converter}:r.converter?.fromAttribute!==void 0?r.converter:X;this._$Em=s;let c=o.fromAttribute(e,r.type);this[s]=c??this._$Ej?.get(s)??c,this._$Em=null}}requestUpdate(t,e,i,s=!1,r){if(t!==void 0){let o=this.constructor;if(s===!1&&(r=this[t]),i??=o.getPropertyOptions(t),!((i.hasChanged??pe)(r,e)||i.useDefault&&i.reflect&&r===this._$Ej?.get(t)&&!this.hasAttribute(o._$Eu(t,i))))return;this.C(t,e,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(t,e,{useDefault:i,reflect:s,wrapped:r},o){i&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,o??e??this[t]),r!==!0||o!==void 0)||(this._$AL.has(t)||(this.hasUpdated||i||(e=void 0),this._$AL.set(t,e)),s===!0&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let t=this.scheduleUpdate();return t!=null&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[s,r]of this._$Ep)this[s]=r;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[s,r]of i){let{wrapped:o}=r,c=this[s];o!==!0||this._$AL.has(s)||c===void 0||this.C(s,void 0,r,c)}}let t=!1,e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(e)):this._$EM()}catch(i){throw t=!1,this._$EM(),i}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(t){}firstUpdated(t){}};R.elementStyles=[],R.shadowRootOptions={mode:"open"},R[Y("elementProperties")]=new Map,R[Y("finalized")]=new Map,ni?.({ReactiveElement:R}),(de.reactiveElementVersions??=[]).push("2.1.2");var Le=globalThis,Ze=n=>n,ue=Le.trustedTypes,et=ue?ue.createPolicy("lit-html",{createHTML:n=>n}):void 0,ot="$lit$",H=`lit$${Math.random().toFixed(9).slice(2)}$`,at="?"+H,si=`<${at}>`,N=document,Q=()=>N.createComment(""),Z=n=>n===null||typeof n!="object"&&typeof n!="function",He=Array.isArray,ri=n=>He(n)||typeof n?.[Symbol.iterator]=="function",Ce=`[ 	
\f\r]`,J=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,tt=/-->/g,it=/>/g,O=RegExp(`>|${Ce}(?:([^\\s"'>=/]+)(${Ce}*=${Ce}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),nt=/'/g,st=/"/g,ct=/^(?:script|style|textarea|title)$/i,Oe=n=>(t,...e)=>({_$litType$:n,strings:t,values:e}),l=Oe(1),on=Oe(2),an=Oe(3),T=Symbol.for("lit-noChange"),p=Symbol.for("lit-nothing"),rt=new WeakMap,D=N.createTreeWalker(N,129);function lt(n,t){if(!He(n)||!n.hasOwnProperty("raw"))throw Error("invalid template strings array");return et!==void 0?et.createHTML(t):t}var oi=(n,t)=>{let e=n.length-1,i=[],s,r=t===2?"<svg>":t===3?"<math>":"",o=J;for(let c=0;c<e;c++){let a=n[c],u,_,h=-1,b=0;for(;b<a.length&&(o.lastIndex=b,_=o.exec(a),_!==null);)b=o.lastIndex,o===J?_[1]==="!--"?o=tt:_[1]!==void 0?o=it:_[2]!==void 0?(ct.test(_[2])&&(s=RegExp("</"+_[2],"g")),o=O):_[3]!==void 0&&(o=O):o===O?_[0]===">"?(o=s??J,h=-1):_[1]===void 0?h=-2:(h=o.lastIndex-_[2].length,u=_[1],o=_[3]===void 0?O:_[3]==='"'?st:nt):o===st||o===nt?o=O:o===tt||o===it?o=J:(o=O,s=void 0);let w=o===O&&n[c+1].startsWith("/>")?" ":"";r+=o===J?a+si:h>=0?(i.push(u),a.slice(0,h)+ot+a.slice(h)+H+w):a+H+(h===-2?c:w)}return[lt(n,r+(n[e]||"<?>")+(t===2?"</svg>":t===3?"</math>":"")),i]},ee=class n{constructor({strings:t,_$litType$:e},i){let s;this.parts=[];let r=0,o=0,c=t.length-1,a=this.parts,[u,_]=oi(t,e);if(this.el=n.createElement(u,i),D.currentNode=this.el.content,e===2||e===3){let h=this.el.content.firstChild;h.replaceWith(...h.childNodes)}for(;(s=D.nextNode())!==null&&a.length<c;){if(s.nodeType===1){if(s.hasAttributes())for(let h of s.getAttributeNames())if(h.endsWith(ot)){let b=_[o++],w=s.getAttribute(h).split(H),L=/([.?@])?(.*)/.exec(b);a.push({type:1,index:r,name:L[2],strings:w,ctor:L[1]==="."?Re:L[1]==="?"?Te:L[1]==="@"?Pe:j}),s.removeAttribute(h)}else h.startsWith(H)&&(a.push({type:6,index:r}),s.removeAttribute(h));if(ct.test(s.tagName)){let h=s.textContent.split(H),b=h.length-1;if(b>0){s.textContent=ue?ue.emptyScript:"";for(let w=0;w<b;w++)s.append(h[w],Q()),D.nextNode(),a.push({type:2,index:++r});s.append(h[b],Q())}}}else if(s.nodeType===8)if(s.data===at)a.push({type:2,index:r});else{let h=-1;for(;(h=s.data.indexOf(H,h+1))!==-1;)a.push({type:7,index:r}),h+=H.length-1}r++}}static createElement(t,e){let i=N.createElement("template");return i.innerHTML=t,i}};function V(n,t,e=n,i){if(t===T)return t;let s=i!==void 0?e._$Co?.[i]:e._$Cl,r=Z(t)?void 0:t._$litDirective$;return s?.constructor!==r&&(s?._$AO?.(!1),r===void 0?s=void 0:(s=new r(n),s._$AT(n,e,i)),i!==void 0?(e._$Co??=[])[i]=s:e._$Cl=s),s!==void 0&&(t=V(n,s._$AS(n,t.values),s,i)),t}var Ee=class{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){let{el:{content:e},parts:i}=this._$AD,s=(t?.creationScope??N).importNode(e,!0);D.currentNode=s;let r=D.nextNode(),o=0,c=0,a=i[0];for(;a!==void 0;){if(o===a.index){let u;a.type===2?u=new te(r,r.nextSibling,this,t):a.type===1?u=new a.ctor(r,a.name,a.strings,this,t):a.type===6&&(u=new Me(r,this,t)),this._$AV.push(u),a=i[++c]}o!==a?.index&&(r=D.nextNode(),o++)}return D.currentNode=N,s}p(t){let e=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}},te=class n{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,i,s){this.type=2,this._$AH=p,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=s,this._$Cv=s?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode,e=this._$AM;return e!==void 0&&t?.nodeType===11&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=V(this,t,e),Z(t)?t===p||t==null||t===""?(this._$AH!==p&&this._$AR(),this._$AH=p):t!==this._$AH&&t!==T&&this._(t):t._$litType$!==void 0?this.$(t):t.nodeType!==void 0?this.T(t):ri(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==p&&Z(this._$AH)?this._$AA.nextSibling.data=t:this.T(N.createTextNode(t)),this._$AH=t}$(t){let{values:e,_$litType$:i}=t,s=typeof i=="number"?this._$AC(t):(i.el===void 0&&(i.el=ee.createElement(lt(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===s)this._$AH.p(e);else{let r=new Ee(s,this),o=r.u(this.options);r.p(e),this.T(o),this._$AH=r}}_$AC(t){let e=rt.get(t.strings);return e===void 0&&rt.set(t.strings,e=new ee(t)),e}k(t){He(this._$AH)||(this._$AH=[],this._$AR());let e=this._$AH,i,s=0;for(let r of t)s===e.length?e.push(i=new n(this.O(Q()),this.O(Q()),this,this.options)):i=e[s],i._$AI(r),s++;s<e.length&&(this._$AR(i&&i._$AB.nextSibling,s),e.length=s)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){let i=Ze(t).nextSibling;Ze(t).remove(),t=i}}setConnected(t){this._$AM===void 0&&(this._$Cv=t,this._$AP?.(t))}},j=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,i,s,r){this.type=1,this._$AH=p,this._$AN=void 0,this.element=t,this.name=e,this._$AM=s,this.options=r,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=p}_$AI(t,e=this,i,s){let r=this.strings,o=!1;if(r===void 0)t=V(this,t,e,0),o=!Z(t)||t!==this._$AH&&t!==T,o&&(this._$AH=t);else{let c=t,a,u;for(t=r[0],a=0;a<r.length-1;a++)u=V(this,c[i+a],e,a),u===T&&(u=this._$AH[a]),o||=!Z(u)||u!==this._$AH[a],u===p?t=p:t!==p&&(t+=(u??"")+r[a+1]),this._$AH[a]=u}o&&!s&&this.j(t)}j(t){t===p?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}},Re=class extends j{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===p?void 0:t}},Te=class extends j{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==p)}},Pe=class extends j{constructor(t,e,i,s,r){super(t,e,i,s,r),this.type=5}_$AI(t,e=this){if((t=V(this,t,e,0)??p)===T)return;let i=this._$AH,s=t===p&&i!==p||t.capture!==i.capture||t.once!==i.once||t.passive!==i.passive,r=t!==p&&(i===p||s);s&&this.element.removeEventListener(this.name,this,i),r&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}},Me=class{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){V(this,t)}};var ai=Le.litHtmlPolyfillSupport;ai?.(ee,te),(Le.litHtmlVersions??=[]).push("3.3.3");var dt=(n,t,e)=>{let i=e?.renderBefore??t,s=i._$litPart$;if(s===void 0){let r=e?.renderBefore??null;i._$litPart$=s=new te(t.insertBefore(Q(),r),r,void 0,e??{})}return s._$AI(n),s};var De=globalThis,v=class extends R{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){let e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=dt(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return T}};v._$litElement$=!0,v.finalized=!0,De.litElementHydrateSupport?.({LitElement:v});var ci=De.litElementPolyfillSupport;ci?.({LitElement:v});(De.litElementVersions??=[]).push("4.2.2");var k=n=>(t,e)=>{e!==void 0?e.addInitializer(()=>{customElements.define(n,t)}):customElements.define(n,t)};var li={attribute:!0,type:String,converter:X,reflect:!1,hasChanged:pe},di=(n=li,t,e)=>{let{kind:i,metadata:s}=e,r=globalThis.litPropertyMetadata.get(s);if(r===void 0&&globalThis.litPropertyMetadata.set(s,r=new Map),i==="setter"&&((n=Object.create(n)).wrapped=!0),r.set(e.name,n),i==="accessor"){let{name:o}=e;return{set(c){let a=t.get.call(this);t.set.call(this,c),this.requestUpdate(o,a,n,!0,c)},init(c){return c!==void 0&&this.C(o,void 0,n,c),c}}}if(i==="setter"){let{name:o}=e;return function(c){let a=this[o];t.call(this,c),this.requestUpdate(o,a,n,!0,c)}}throw Error("Unsupported decorator location: "+i)};function f(n){return(t,e)=>typeof e=="object"?di(n,t,e):((i,s,r)=>{let o=s.hasOwnProperty(r);return s.constructor.createProperty(r,i),o?Object.getOwnPropertyDescriptor(s,r):void 0})(n,t,e)}function g(n){return f({...n,state:!0,attribute:!1})}var pt={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},fe=n=>(...t)=>({_$litDirective$:n,values:t}),ge=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,e,i){this._$Ct=t,this._$AM=e,this._$Ci=i}_$AS(t,e){return this.update(t,e)}update(t,e){return this.render(...e)}};var U=class extends ge{constructor(t){if(super(t),this.it=p,t.type!==pt.CHILD)throw Error(this.constructor.directiveName+"() can only be used in child bindings")}render(t){if(t===p||t==null)return this._t=void 0,this.it=t;if(t===T)return t;if(typeof t!="string")throw Error(this.constructor.directiveName+"() called with a non-string value");if(t===this.it)return this._t;this.it=t;let e=[t];return e.raw=e,this._t={_$litType$:this.constructor.resultType,strings:e,values:[]}}};U.directiveName="unsafeHTML",U.resultType=1;var Xn=fe(U);var ie=class extends U{};ie.directiveName="unsafeSVG",ie.resultType=2;var ut=fe(ie);var pi={"key-round":'<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',lock:'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',"lock-open":'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',phone:'<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',"phone-off":'<path d="M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272"/><path d="M22 2 2 22"/><path d="M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473"/>',mic:'<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',"mic-off":'<path d="M12 19v3"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M16.95 16.95A7 7 0 0 1 5 12v-2"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="m2 2 20 20"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>',"volume-2":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',"volume-x":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',timer:'<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',"refresh-cw":'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',"door-open":'<path d="M11 20H2"/><path d="M11 4.562v16.157a1 1 0 0 0 1.242.97L19 20V5.562a2 2 0 0 0-1.515-1.94l-4-1A2 2 0 0 0 11 4.561z"/><path d="M11 4H8a2 2 0 0 0-2 2v14"/><path d="M14 12h.01"/><path d="M22 20h-3"/>',"video-off":'<path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/>',"wifi-off":'<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',"circle-check":'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',"chevron-right":'<path d="m9 18 6-6-6-6"/>',"bell-ring":'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M22 8c0-2.3-.8-4.3-2-6"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/>',"loader-circle":'<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',"door-closed":'<path d="M10 12h.01"/><path d="M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14"/><path d="M2 20h20"/>'},I=class extends v{constructor(){super(...arguments);this.name=""}render(){let e=pi[this.name]??"";return l`<svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >${ut(e)}</svg>`}};I.styles=x`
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
  `,d([f()],I.prototype,"name",2),I=d([k("eg-icon")],I);function B(n){return(n?.locale?.language??n?.language??"").toLowerCase().startsWith("en")?"en":"ru"}var ht={status:{ringing:"\u0412\u0445\u043E\u0434\u044F\u0449\u0438\u0439 \u0432\u044B\u0437\u043E\u0432",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435\u2026",active:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",ended:"\u0412\u044B\u0437\u043E\u0432 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D",error:"\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u0430"},compact:{call:"\u0412\u044B\u0437\u043E\u0432",talk:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435\u2026",ended:"\u0417\u0430\u0432\u0435\u0440\u0448\u0451\u043D",error:"\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u0430"},nameFallback:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D",minimize:"\u0421\u0432\u0435\u0440\u043D\u0443\u0442\u044C",idle:{title:"\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u044B\u0437\u043E\u0432\u0430",sub:"\u0412\u0438\u0434\u0435\u043E \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u043F\u0440\u0438 \u0437\u0432\u043E\u043D\u043A\u0435 \u0432 \u0434\u043E\u043C\u043E\u0444\u043E\u043D"},action:{accept:"\u041F\u0440\u0438\u043D\u044F\u0442\u044C",reject:"\u041E\u0442\u043A\u043B\u043E\u043D\u0438\u0442\u044C",cancel:"\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u044F\u0435\u043C\u2026",hangup:"\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C",retry:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",close:"\u0417\u0430\u043A\u0440\u044B\u0442\u044C",sound:"\u0417\u0432\u0443\u043A",soundOff:"\u0417\u0432\u0443\u043A \u0432\u044B\u043A\u043B.",mic:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",micNoAccess:"\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430",micOn:"\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",micOff:"\u0412\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D"},micBanner:{no_https:{title:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D",sub:"\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 Home Assistant \u043F\u043E HTTPS, \u0447\u0442\u043E\u0431\u044B \u0433\u043E\u0432\u043E\u0440\u0438\u0442\u044C \u0432 \u0434\u043E\u043C\u043E\u0444\u043E\u043D."},denied:{title:"\u0414\u043E\u0441\u0442\u0443\u043F \u043A \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D\u0443 \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D",sub:"\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u0435 \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u0434\u043B\u044F \u044D\u0442\u043E\u0433\u043E \u0441\u0430\u0439\u0442\u0430 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430.",cta:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C"},prompt:{title:"\u041D\u0443\u0436\u0435\u043D \u0434\u043E\u0441\u0442\u0443\u043F \u043A \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D\u0443",sub:"\u041D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C\xBB, \u0447\u0442\u043E\u0431\u044B \u0432\u0430\u0441 \u0431\u044B\u043B\u043E \u0441\u043B\u044B\u0448\u043D\u043E.",cta:"\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C"}},stage:{cameraOff:{title:"\u0412\u0438\u0434\u0435\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E",sub:"\u0410\u0443\u0434\u0438\u043E\u0432\u044B\u0437\u043E\u0432 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u0442\u0441\u044F"},connectionLost:{title:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435 \u043F\u0440\u0435\u0440\u0432\u0430\u043D\u043E",sub:"\u041F\u0440\u043E\u0431\u0443\u0435\u043C \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C\u2026"},soundOffChip:"\u0417\u0432\u0443\u043A \u0432\u044B\u043A\u043B.",unmuteAria:"\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0437\u0432\u0443\u043A",unmuteCta:"\u041D\u0430\u0436\u043C\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0432\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0437\u0432\u0443\u043A"},video:{noVideo:"\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u0438\u0434\u0435\u043E",cameraUnavailable:"\u041A\u0430\u043C\u0435\u0440\u0430 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430",loading:"\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0432\u0438\u0434\u0435\u043E\u2026",playerUnavailable:"\u0412\u0438\u0434\u0435\u043E\u043F\u043B\u0435\u0435\u0440 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u2014 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 HA \u0438\u043B\u0438 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0435 advanced-camera-card"},open:{labelDefault:"\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C",opened:"\u041E\u0442\u043A\u0440\u044B\u0442\u043E",opening:"\u041E\u0442\u043A\u0440\u044B\u0432\u0430\u044E\u2026",slide:"\u041E\u0442\u043A\u0440\u044B\u0442\u044C",hold:"\u0423\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0439\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C",captionOpened:"\u0414\u0432\u0435\u0440\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u0430",captionError:"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u044C \xB7 \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",captionSlideHint:"\u0421\u0434\u0432\u0438\u043D\u044C\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C",holdAriaSuffix:"\u2014 \u0443\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0439\u0442\u0435"},testCall:{title:"\u0423\u0447\u0435\u0431\u043D\u044B\u0439 \u0432\u044B\u0437\u043E\u0432",call:"\u041F\u043E\u0437\u0432\u043E\u043D\u0438\u0442\u044C (\u0443\u0447\u0435\u0431\u043D\u044B\u0439 \u0432\u044B\u0437\u043E\u0432)",ringing:"\u0417\u0432\u043E\u043D\u0438\u043C\u2026",active:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",ended:"\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E",endedPreempted:"\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E: \u043F\u0440\u0435\u0440\u0432\u0430\u043D \u043D\u0430\u0441\u0442\u043E\u044F\u0449\u0438\u043C \u0437\u0432\u043E\u043D\u043A\u043E\u043C",busy:"\u0421\u0435\u0439\u0447\u0430\u0441 \u0438\u0434\u0451\u0442 \u0434\u0440\u0443\u0433\u043E\u0439 \u0432\u044B\u0437\u043E\u0432",hangup:"\u041E\u0442\u0431\u043E\u0439",mic:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",label:"\u0423\u0447\u0435\u0431\u043D\u044B\u0439 \u0432\u044B\u0437\u043E\u0432",guestNotice:"\u0412\u044B \u2014 \u0433\u043E\u0441\u0442\u044C \u0443\u0447\u0435\u0431\u043D\u043E\u0433\u043E \u0432\u044B\u0437\u043E\u0432\u0430",openDisabled:"\u0423\u0447\u0435\u0431\u043D\u044B\u0439 \u0432\u044B\u0437\u043E\u0432 \u2014 \u0434\u0432\u0435\u0440\u044C \u043D\u0435 \u043E\u0442\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F"}},ui={status:{ringing:"Incoming call",connecting:"Connecting\u2026",active:"In call",ended:"Call ended",error:"Call error"},compact:{call:"Call",talk:"In call",connecting:"Connecting\u2026",ended:"Ended",error:"Call error"},nameFallback:"Intercom",minimize:"Minimize",idle:{title:"No active call",sub:"Video appears when someone calls"},action:{accept:"Answer",reject:"Decline",cancel:"Cancel",connecting:"Connecting\u2026",hangup:"Hang up",retry:"Retry",close:"Close",sound:"Sound",soundOff:"Sound off",mic:"Mic",micNoAccess:"No access",micOn:"Turn microphone on",micOff:"Turn microphone off"},micBanner:{no_https:{title:"Microphone unavailable",sub:"Open Home Assistant over HTTPS to talk to the intercom."},denied:{title:"Microphone blocked",sub:"Allow the microphone for this site in your browser settings.",cta:"Retry"},prompt:{title:"Microphone access needed",sub:"Tap \u201CAllow\u201D so you can be heard.",cta:"Allow"}},stage:{cameraOff:{title:"Video unavailable",sub:"Audio call continues"},connectionLost:{title:"Connection lost",sub:"Trying to reconnect\u2026"},soundOffChip:"Sound off",unmuteAria:"Turn sound on",unmuteCta:"Tap to turn on sound"},video:{noVideo:"No active video",cameraUnavailable:"Camera unavailable",loading:"Loading video\u2026",playerUnavailable:"Video player unavailable \u2014 update HA or install advanced-camera-card"},open:{labelDefault:"Open door",opened:"Opened",opening:"Opening\u2026",slide:"Open",hold:"Hold to open",captionOpened:"Door opened",captionError:"Couldn\u2019t open \xB7 Retry",captionSlideHint:"Slide to open the door",holdAriaSuffix:"\u2014 hold"},testCall:{title:"Test call",call:"Call (test call)",ringing:"Calling\u2026",active:"In call",ended:"Ended",endedPreempted:"Ended: interrupted by a real call",busy:"Another call is in progress",hangup:"Hang up",mic:"Microphone",label:"Test call",guestNotice:"You are the guest of a test call",openDisabled:"Test call \u2014 the door will not open"}},hi={ru:ht,en:ui};function m(n){return hi[n]??ht}var gi={ru:{title:"\u0421\u043E\u0431\u044B\u0442\u0438\u044F",event:{call_accepted:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D: \u043F\u0440\u0438\u043D\u044F\u0442 \u0437\u0432\u043E\u043D\u043E\u043A",call_missed:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D: \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D \u0437\u0432\u043E\u043D\u043E\u043A"},empty:"\u0421\u043E\u0431\u044B\u0442\u0438\u0439 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442",unavailable:"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0438\u0441\u0442\u043E\u0440\u0438\u044E",retry:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",refresh:"\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C",more:"\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0435\u0449\u0451",loading:"\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0438\u0441\u0442\u043E\u0440\u0438\u0438\u2026",devices:"\u0423\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430",allDevices:"\u0412\u0441\u0435 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430"},en:{title:"Events",event:{call_accepted:"Intercom: answered call",call_missed:"Intercom: missed call"},empty:"No events yet",unavailable:"Unable to load history",retry:"Retry",refresh:"Refresh",more:"Show more",loading:"Loading history\u2026",devices:"Devices",allDevices:"All devices"}};function Ne(n){return typeof n=="object"&&n!==null&&!Array.isArray(n)}function fi(n){return n==="call_accepted"||n==="call_missed"}function _i(n){let t=Ne(n)?n:{},e=typeof t.entity_id=="string"?t.entity_id:"",i=typeof t.source_name=="string"?t.source_name:"",r=(Array.isArray(t.events)?t.events:[]).flatMap(o=>{if(!Ne(o)||typeof o.event_id!="string"||o.event_id.length===0||!fi(o.event_type)||typeof o.occurred_at!="number"||!Number.isFinite(o.occurred_at))return[];let c=typeof o.place_id=="string"?o.place_id:"",a=typeof o.source_id=="string"?o.source_id:"",u=typeof o.source_name=="string"&&o.source_name?o.source_name:i;return[{event_id:o.event_id,event_type:o.event_type,occurred_at:o.occurred_at,feed_id:e,feed_name:i,source_key:c&&a?`${e}:${c}:${a}`:e,source_name:u}]});return{entity_id:e,source_name:i,events:r,page:Number.isInteger(t.page)&&Number(t.page)>=0?Number(t.page):0,last:t.last===!0}}async function gt(n,t,e){let i=await n.callWS({type:"elektronny_gorod/history",entity_id:t,page:e}),s=_i(i);if(s.entity_id!==t)throw new Error("History response entity does not match the request");return s}function _e(n,t){let e=new Map;for(let i of[...n,...t])e.set(`${i.feed_id}:${i.event_id}`,i);return[...e.values()].sort((i,s)=>s.occurred_at-i.occurred_at)}function ft(n,t,e){let i=new Set(e);return _e(n.filter(s=>!i.has(s.feed_id)),t)}function Ue(n,t=!1){let e=new Map;for(let i of n){let s=i.source_name||i.feed_name,r=t&&i.feed_name&&i.feed_name!==s?`${s} \xB7 ${i.feed_name}`:s;i.source_key&&r&&e.set(i.source_key,{key:i.source_key,label:r})}return[...e.values()].sort((i,s)=>i.label.localeCompare(s.label,"ru"))}function _t(n,t){return t?n.filter(e=>e.source_key===t):[...n]}function mt(n,t,e){return n.flatMap(i=>{if(e)return[{entityId:i,page:0}];let s=t.get(i);return s?.last?[]:[{entityId:i,page:s?s.page+1:0}]})}function vt(n,t,e){let i=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:e}),s=new Intl.DateTimeFormat(t==="en"?"en-US":"ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:e}),r=new Map;for(let o of[...n].sort((c,a)=>a.occurred_at-c.occurred_at)){let c=new Date(o.occurred_at*1e3),a=i.format(c),u=r.get(a)??{key:a,label:s.format(c),events:[]};u.events.push(o),r.set(a,u)}return[...r.values()]}function bt(n,t,e){return new Intl.DateTimeFormat(t==="en"?"en-US":"ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:e}).format(new Date(n*1e3))}function yt(n){if(!Ne(n))throw new Error("eg-event-history-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'entity' \u0438\u043B\u0438 'entities'");let t=[...typeof n.entity=="string"&&n.entity?[n.entity]:[],...Array.isArray(n.entities)?n.entities:[]],e=[...new Set(t)];if(!e.length)throw new Error("eg-event-history-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'entity' \u0438\u043B\u0438 'entities'");if(e.some(i=>typeof i!="string"||!i.startsWith("event.")))throw new Error("eg-event-history-card: \u0432\u0441\u0435 'entity' \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C event-\u0441\u0443\u0449\u043D\u043E\u0441\u0442\u044F\u043C\u0438");return{entities:e,...typeof n.title=="string"&&n.title?{title:n.title}:{}}}function me(n){return gi[n]}var E=x`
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
`,mi={idle:"var(--eg-text-2)",ringing:"var(--eg-warning)",connecting:"var(--eg-primary)",active:"var(--eg-success)",ended:"var(--eg-text-2)",error:"var(--eg-error)"};function ne(n){return mi[n]??"var(--eg-text-2)"}var xt=[E,x`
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
  `];var S=class extends v{constructor(){super(...arguments);this._events=[];this._selectedSource="";this._loading=!1;this._loaded=!1;this._error="";this._loadedEntitiesKey="";this._feedStates=new Map;this._refresh=()=>{this._loading||this._loadPages(!0)};this._more=()=>{!this._loading&&!this._allLast&&this._loadPages(!1)}}setConfig(e){this._config=yt(e)}getCardSize(){return 5}static getStubConfig(){return{entities:["event.account_123456_place_7890_event_history"]}}updated(e){if(!e.has("hass")&&!e.has("_config"))return;let i=this._config?.entities,s=i?.join("\0")??"";!this.hass||!i?.length||s===this._loadedEntitiesKey||(this._loadedEntitiesKey=s,this._events=[],this._selectedSource="",this._feedStates=new Map,this._loaded=!1,this._loadPages(!0))}get _lang(){return B(this.hass)}get _allLast(){let e=this._config?.entities??[];return e.length>0&&e.every(i=>this._feedStates.get(i)?.last===!0)}async _loadPages(e){let i=this.hass,s=this._config?.entities;if(!i||!s?.length)return;let r=s.join("\0"),o=mt(s,this._feedStates,e);if(o.length){this._loading=!0,this._error="";try{let c=await Promise.allSettled(o.map(({entityId:b,page:w})=>gt(i,b,w)));if(this._loadedEntitiesKey!==r)return;let a=[],u=!1,_=!1,h=[];if(c.forEach((b,w)=>{if(b.status==="rejected"){u=!0;return}_=!0,a=_e(a,b.value.events);let L=o[w]?.entityId;L&&(h.push(L),this._feedStates.set(L,{page:b.value.page,last:b.value.last}))}),_){this._events=e?ft(this._events,a,h):_e(this._events,a);let b=Ue(this._events,s.length>1);this._selectedSource&&!b.some(w=>w.key===this._selectedSource)&&(this._selectedSource="")}u&&(this._error=me(this._lang).unavailable),this._loaded=!0}catch{this._loadedEntitiesKey===r&&(this._error=me(this._lang).unavailable)}finally{this._loadedEntitiesKey===r&&(this._loading=!1,this._loaded=!0)}}}render(){let e=me(this._lang),i=Ue(this._events,(this._config?.entities.length??0)>1),s=_t(this._events,this._selectedSource),r=vt(s,this._lang);return l`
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
          ${this._renderBody(r,e,i)}
          ${this._loaded&&this._error?l`<p class="inline-error" role="alert">${this._error}</p>`:p}
          ${this._loaded&&!this._allLast?l`<footer><button class="more" ?disabled=${this._loading} @click=${this._more}>
                ${this._loading?e.loading:e.more}
              </button></footer>`:p}
        </div>
      </ha-card>
    `}_renderBody(e,i,s){return!this._loaded&&this._loading?l`<div class="state" role="status" aria-label=${i.loading}>
        <div class="skeleton"><div class="skeleton-line"></div><div class="skeleton-line"></div></div>
      </div>`:!this._events.length&&this._error?l`<div class="state error" role="alert">
        <span>${this._error}</span>
        <button class="retry" @click=${this._refresh}>${i.retry}</button>
      </div>`:e.length?l`${e.map(r=>l`
      <section aria-labelledby="day-${r.key}">
        <h3 id="day-${r.key}">${r.label}</h3>
        <ul class="events">
          ${r.events.map(o=>this._renderEvent(o,i,s))}
        </ul>
      </section>
    `)}`:l`<div class="state">${i.empty}</div>`}_renderEvent(e,i,s){let r=e.event_type==="call_missed",o=new Date(e.occurred_at*1e3),c=s.find(a=>a.key===e.source_key)?.label??e.source_name;return l`<li class="event ${r?"missed":"accepted"}">
      <span class="event-icon"><eg-icon name=${r?"phone-off":"phone"}></eg-icon></span>
      <span class="event-copy">
        <span class="event-title">${i.event[e.event_type]}</span>
        ${c?l`<span class="source">${c}</span>`:p}
      </span>
      <time datetime=${o.toISOString()}>${bt(e.occurred_at,this._lang)}</time>
    </li>`}_renderFilters(e,i){return l`<div class="filters" aria-label=${i.devices}>
      <button
        class="chip ${this._selectedSource?"":"active"}"
        aria-pressed=${this._selectedSource?"false":"true"}
        @click=${()=>{this._selectedSource=""}}
      >${i.allDevices}</button>
      ${e.map(s=>l`<button
        class="chip ${this._selectedSource===s.key?"active":""}"
        aria-pressed=${this._selectedSource===s.key?"true":"false"}
        @click=${()=>{this._selectedSource=s.key}}
      >${s.label}</button>`)}
    </div>`}};S.styles=xt,d([f({attribute:!1})],S.prototype,"hass",2),d([g()],S.prototype,"_config",2),d([g()],S.prototype,"_events",2),d([g()],S.prototype,"_selectedSource",2),d([g()],S.prototype,"_loading",2),d([g()],S.prototype,"_loaded",2),d([g()],S.prototype,"_error",2),S=d([k("eg-event-history-card")],S);var be="custom_components.elektronny_gorod.card",vi="eg-card diag ",bi={intervalMs:2e3,minGapMs:500},yi=20;function ye(n){let t=/Android/i.test(n)?"android":/iPhone|iPad|iPod/i.test(n)?"ios":/Macintosh|Mac OS X/i.test(n)?"mac":/Windows/i.test(n)?"windows":/Linux|X11/i.test(n)?"linux":"other",e=/Edg\//.test(n)?`edge${ve(n,/Edg\/(\d+)/)}`:/Firefox\//.test(n)?`firefox${ve(n,/Firefox\/(\d+)/)}`:/Chrome\//.test(n)?`chrome${ve(n,/Chrome\/(\d+)/)}`:/Safari\//.test(n)||/AppleWebKit/.test(n)?`safari${ve(n,/Version\/(\d+)/)}`:"other",i=[t,e];return(/; wv\)/.test(n)||/iPhone|iPad/.test(n)&&!/Safari\//.test(n))&&i.push("webview"),/Home ?Assistant/i.test(n)&&i.push("ha-app"),i.join("/")}function ve(n,t){return t.exec(n)?.[1]??""}function $t(n){let t=new Map,e=[];for(let o of n)e.push(o),typeof o.id=="string"&&t.set(o.id,o);let i=e.find(o=>o.type==="transport"&&typeof o.selectedCandidatePairId=="string"),s=(i&&t.get(i.selectedCandidatePairId))??e.find(o=>o.type==="candidate-pair"&&(o.selected===!0||o.nominated===!0&&o.state==="succeeded")),r={};if(s){let o=t.get(s.localCandidateId),c=t.get(s.remoteCandidateId);r.pair={state:s.state,local:wt(o),remote:wt(c),rtt_ms:typeof s.currentRoundTripTime=="number"?Math.round(s.currentRoundTripTime*1e3):void 0}}for(let o of e){if(o.type!=="inbound-rtp")continue;let c=o.kind??o.mediaType;c==="video"?r.in_video=kt(o,["bytesReceived","packetsReceived","packetsLost","framesReceived","framesDecoded","framesDropped","keyFramesDecoded","pliCount","nackCount","freezeCount"]):c==="audio"&&(r.in_audio=kt(o,["bytesReceived","packetsReceived","packetsLost"]))}return r}function wt(n){if(!n)return;let t=typeof n.candidateType=="string"?n.candidateType:"?",e=typeof n.protocol=="string"?n.protocol:"?",i=typeof n.relayProtocol=="string"?`/${n.relayProtocol}`:"";return`${t}/${e}${i}`}function kt(n,t){let e={};for(let i of t)typeof n[i]=="number"&&(e[i]=n[i]);return e}var xi=/(^|_)(address|ip|port|url|token|candidate|place|account|call_?id|entity)/i,wi=/\b(?:\d{1,3}\.){3}\d{1,3}\b/,ki=/\b[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}\b/i;function ze(n){if(Array.isArray(n))return n.map(ze);if(n&&typeof n=="object"){let t={};for(let[e,i]of Object.entries(n))xi.test(e)||i===void 0||(t[e]=ze(i));return t}return typeof n=="string"&&(wi.test(n)||ki.test(n)||/:\/\//.test(n))?"[scrubbed]":n}function St(n,t){let e=[...n.querySelectorAll(t)];for(let i of n.querySelectorAll("*"))i.shadowRoot&&e.push(...St(i.shadowRoot,t));return e}var At=[["ha-web-rtc-player","webrtc"],["ha-hls-player","hls"],["webrtc-camera","webrtc-camera"]];function Ct(n){return At.filter(([t])=>St(n,t).length>0).map(([,t])=>t)}function je(n){let e=n.getRootNode().host?.localName??"?";return At.find(([i])=>i===e)?.[1]??e}function Et(n){let t=typeof n.getVideoPlaybackQuality=="function"?n.getVideoPlaybackQuality():void 0;return{by:je(n),paused:n.paused,muted:n.muted,rs:n.readyState,ct:Math.round((n.currentTime||0)*10)/10,frames:t?.totalVideoFrames,dropped:t?.droppedVideoFrames,w:n.videoWidth||void 0,h:n.videoHeight||void 0}}var Ve="__egCallPeerConnections";function Rt(n=window){let t=n,e=t.RTCPeerConnection;if(t[Ve]||typeof e!="function"||typeof WeakRef!="function")return;let i=new Set,s=class extends e{constructor(...o){super(...o),i.add(new WeakRef(this))}};t.RTCPeerConnection=s,t[Ve]=i}function Tt(n,t=window){let e=t[Ve],i=n.srcObject;if(!e||!i||typeof i.getTracks!="function")return;let s=new Set(i.getTracks());for(let r of e){let o=r.deref();if(!o||o.connectionState==="closed"){e.delete(r);continue}if(o.getReceivers().some(c=>s.has(c.track)))return o}}var G=class{constructor(t,e,i=bi,s=()=>Date.now()){this._collect=t;this._send=e;this._opts=i;this._now=s;this._pending=[];this._lastSent=Number.NEGATIVE_INFINITY;this._seq=0;this._t0=0;this._epoch=0;this._chain=Promise.resolve()}get running(){return this._timer!==void 0}start(t="start"){if(this.running){this.event(t);return}this._t0=this._now(),this._seq=0,this._lastSent=Number.NEGATIVE_INFINITY,this._timer=setInterval(()=>this._tick(),this._opts.intervalMs),this.event(t)}event(t){if(!this.running)return;this._pending[this._pending.length-1]!==t&&this._pending.length<yi&&this._pending.push(t);let e=this._lastSent+this._opts.minGapMs-this._now();e<=0?this._flush():this._flushTimer||(this._flushTimer=setTimeout(()=>{this._flushTimer=void 0,this._flush()},e))}stop(t="stop"){this.running&&(clearInterval(this._timer),this._timer=void 0,this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0,this._pending.push(t),this._flush())}cancel(){this._timer&&clearInterval(this._timer),this._timer=void 0,this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0,this._pending=[],this._epoch++}_tick(){this._now()-this._lastSent<this._opts.minGapMs||this._flush()}_flush(){this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0;let t=this._pending;this._pending=[],this._lastSent=this._now();let e=++this._seq,i=(this._lastSent-this._t0)/1e3,s=this._epoch;this._chain=this._chain.then(()=>this._emit(t,e,i,s))}async _emit(t,e,i,s){if(s!==this._epoch)return;let r;try{r=await this._collect()}catch{r={collect_error:!0}}if(s!==this._epoch)return;let o=ze({seq:e,t:Math.round(i*10)/10,ev:t,...r});try{await this._send(vi+JSON.stringify(o))}catch{}}};function P(n){if(n===3)return!0;let t=n&&typeof n=="object"&&"error"in n?n.error:void 0;return!!t&&typeof t=="object"&&t.code===3}function se(n){if(n instanceof Error)return n.message;if(typeof n=="string")return n;if(typeof n=="number")return P(n)?"Connection lost":`\u043E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u044F ${n}`;if(n&&typeof n=="object"){let t=n;if(typeof t.message=="string")return t.message;if(t.error&&typeof t.error.message=="string")return t.error.message}return"\u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043E\u0448\u0438\u0431\u043A\u0430"}function re(n){if(P(n))return"connection_lost";let t=n&&typeof n=="object"&&"code"in n?n.code:void 0;return typeof t=="string"&&/^[a-z0-9_]{1,40}$/i.test(t)?t:"error"}var Pt={type:"elektronny_gorod/intercom_uplink"},Mt={type:"elektronny_gorod/intercom_downlink"};function Ie(n,t){let e=Object.keys(n);return e.length===Object.keys(t).length&&e.every(i=>i in t&&Object.is(n[i],t[i]))}var $i=8e3;function Si(n){let t=~n&255,e=t>>4&7,s=(((t&15)<<3)+132<<e)-132;return t&128?0-s:s}var Ai=(()=>{let n=new Float32Array(256);for(let t=0;t<256;t++)n[t]=Si(t)/32768;return n})();function Ci(n){let t=new Float32Array(n.length);for(let e=0;e<n.length;e++)t[e]=Ai[n[e]];return t}function Ei(n){let t=atob(n),e=new Uint8Array(t.length);for(let i=0;i<t.length;i++)e[i]=t.charCodeAt(i);return e}function Ri(n,t,e){if(t===e||n.length===0)return n;let i=Math.max(1,Math.round(n.length*e/t)),s=new Float32Array(i),r=t/e;for(let o=0;o<i;o++){let c=o*r,a=Math.floor(c),u=c-a,_=n[Math.min(a,n.length-1)],h=n[Math.min(a+1,n.length-1)];s[o]=_+(h-_)*u}return s}var Ti={target:.08,max:.25,min:.01},Be=class{constructor(t=Ti){this._opts=t;this._next=0}schedule(t,e){let i=this._next-t;if(i<this._opts.min)this._next=t+this._opts.target;else if(i>this._opts.max)return null;let s=this._next;return this._next+=e,s}reset(){this._next=0}rebase(t,e){this._next=e+Math.max(0,this._next-t)}floor(t){t>this._next&&(this._next=t)}lead(t){return Math.max(0,this._next-t)}},Pi=160,Lt="playback";function Ht(n){return typeof n=="number"&&Number.isFinite(n)?Math.round(n*1e3):void 0}function Mi(){try{let t=(typeof navigator>"u"?void 0:navigator)?.audioSession?.type;return typeof t=="string"?t:void 0}catch{return}}var W=class{constructor(t,e=()=>{},i=Mt){this._getConn=t;this._onChange=e;this._command=i;this.active=!1;this.lastError="";this._rx=0;this._played=0;this._dropped=0;this._muted=!1;this._route="media";this._captureOpen=!1;this._sched=new Be;this._nativeRate=!0;this._onReady=()=>{let t=this._run,e=this._getConn();if(!t||!this.active||!e?.socket||this._sub?.socket===e.socket||this._resubscribing)return;this._sub=void 0,this._sched.reset(),this._emit("dl_resub");let i=this._subscribe(e,t).then(()=>this._emit("dl_sub")).catch(s=>{this._lostOrFail(t,s)}).finally(()=>{this._resubscribing===i&&(this._resubscribing=void 0)});this._resubscribing=i}}setCommand(t){this._command=t}get engaged(){return this.active||this._starting!==void 0}get blocked(){return this.engaged&&this._output()?.ac.state!=="running"}get route(){return this._route}get muted(){return this._muted}stats(){let t=this._output(),e=t?.ac,i=(this._last??t)?.ac;return{sub:this._sub!==void 0,active:this.active,muted:this._muted,ctx:e?.state??"none",buf_ms:i?Math.round(this._sched.lead(i.currentTime)*1e3):0,rx:this._rx,played:this._played,dropped:this._dropped,route:this._route,ctx_src:t?.src??"none",after_capture:t?.afterCapture??!1,latency_hint:t?.hint,ctx_rate:e?.sampleRate,base_ms:Ht(e?.baseLatency),out_ms:Ht(e?.outputLatency),as_type:Mi()}}setMuted(t){this._muted=t;for(let e of[this._own,this._call])e&&(e.gain.gain.value=t?0:1)}setRoute(t){this._route=t,this._syncCall()}setCapture(t){this._captureOpen!==t&&(this._captureOpen=t,this._syncCall(),this._onChange())}prime(){let t=this._ensureContext();t&&t.state!=="running"&&t.resume().then(this._onChange,()=>{this._emit("ctx_resume_err"),this._onChange()})}start(){if(this.active)return Promise.resolve();if(this._starting)return this._starting;let t={};this._run=t;let e=this._start(t).finally(()=>{this._starting===e&&(this._starting=void 0),this._syncCall(),this._onChange()});return this._starting=e,this._syncCall(),e}stop(){this._run=void 0,this._starting=void 0,this._resubscribing=void 0,this.active=!1,this._dropSub(),this._detachReady(),this._silence(),this._syncCall();let t=this._own?.ac;t&&t.state==="running"&&t.suspend().catch(()=>{}),this._onChange()}dispose(){this.stop();let t=this._own?.ac;this._own=void 0,t&&(t.removeEventListener("statechange",this._onChange),t.close().catch(()=>{}))}async _start(t){this._rx=0,this._played=0,this._dropped=0;let e=this._getConn();if(!e){this._fail(t,"\u043D\u0435\u0442 \u0441\u0432\u044F\u0437\u0438 \u0441 Home Assistant");return}this.prime(),this._attachReady(e);let i=!1;try{await this._subscribe(e,t)}catch(s){if(!this._lostOrFail(t,s))return;i=!0}this._run===t&&(i||this._emit("dl_sub"),this.active=!0,this.lastError="",i&&e.socket&&this._onReady())}_lostOrFail(t,e){return this._emit(`dl_err_${re(e)}`),P(e)?!0:(this._fail(t,se(e)),!1)}async _subscribe(t,e){let i=await t.subscribeMessage(r=>this._onEvent(r,e),this._command,{resubscribe:!1}),s=t.socket;if(this._run!==e||!s){i().catch(()=>{});return}this._sub={unsub:i,socket:s}}_onEvent(t,e){if(this._run===e){if("ended"in t){this._emit("dl_ended"),this.stop();return}t.codec!=="PCMU"||typeof t.data!="string"||this._play(Ci(Ei(t.data)),t.sample_rate??$i)}}_play(t,e){let i=this._output(),s=Math.round(t.length/Pi);if(this._rx+=s,!i||i.ac.state!=="running"||t.length===0){this._dropped+=s;return}i!==this._last&&this._moveTo(i);let r=i.ac,o=t.length/e,c=this._sched.schedule(r.currentTime,o);if(c===null){this._dropped+=s;return}this._played+=s,i.end=Math.max(i.end,c+o);let a=r.createBufferSource();a.buffer=this._buffer(r,t,e),a.connect(i.gain),a.onended=()=>{i.sources.delete(a),a.disconnect()},i.sources.add(a),a.start(c)}_output(){return this._call&&this._call.ac.state==="running"?this._call:this._own}_syncCall(){let t=this._route==="call"&&this._captureOpen&&this.engaged;t&&!this._call?this._openCall():!t&&this._call&&this._closeCall()}_openCall(){let t=window.AudioContext||window.webkitAudioContext;if(!t)return;let e=new t({latencyHint:Lt});e.addEventListener("statechange",()=>this._emit(`call_ctx_${e.state}`)),this._call=this._makeOutput(e,"call",Lt,!0)}_closeCall(){let t=this._call;t&&(this._call=void 0,this._silenceOutput(t),t.ac.close().catch(()=>{}),this._last===t&&(this._last=void 0,this._sched.reset(),this._emit("dl_out_own")))}_moveTo(t){let e=this._last;this._last=t,e&&(e.ac.state==="running"?this._sched.rebase(e.ac.currentTime,t.ac.currentTime):this._sched.reset(),this._emit(`dl_out_${t.src}`)),this._sched.floor(t.end)}_makeOutput(t,e,i,s){let r=t.createGain();return r.gain.value=this._muted?0:1,r.connect(t.destination),{ac:t,gain:r,src:e,hint:i,afterCapture:s,sources:new Set,end:0}}_buffer(t,e,i){if(this._nativeRate)try{let o=t.createBuffer(1,e.length,i);return o.getChannelData(0).set(e),o}catch{this._nativeRate=!1}let s=Ri(e,i,t.sampleRate),r=t.createBuffer(1,s.length,t.sampleRate);return r.getChannelData(0).set(s),r}_ensureContext(){if(this._own)return this._own.ac;let t=window.AudioContext||window.webkitAudioContext;if(!t)return;let e=new t;return this._own=this._makeOutput(e,"own","interactive",this._captureOpen),e.addEventListener("statechange",this._onChange),e.addEventListener("statechange",()=>this._emit(`ctx_${e.state}`)),e}_attachReady(t){this._readyConn!==t&&(this._detachReady(),t.addEventListener?.("ready",this._onReady),this._readyConn=t)}_detachReady(){this._readyConn?.removeEventListener?.("ready",this._onReady),this._readyConn=void 0}_dropSub(){let t=this._sub;this._sub=void 0,t&&this._getConn()?.socket===t.socket&&t.unsub().catch(()=>{})}_silence(){for(let t of[this._own,this._call])t&&this._silenceOutput(t);this._last=void 0,this._sched.reset()}_silenceOutput(t){for(let e of t.sources)try{e.onended=null,e.stop(),e.disconnect()}catch{}t.sources.clear(),t.end=0}_emit(t){try{this.onEvent?.(t)}catch{}}_fail(t,e){this._run===t&&(this.lastError=e,this.stop())}};function Ot(n,t,e=!1){return!t||n==="denied"?!1:n==="granted"||e}function Dt(n,t,e){return n?t==="denied"?"denied":t==="prompt"&&!e?"prompt":"none":"no_https"}function xe(n){try{n.node&&(n.node.port.onmessage=null,n.node.disconnect()),n.src?.disconnect()}catch{}try{n.stream?.getTracks().forEach(t=>t.stop())}catch{}try{n.ac?.close().catch(()=>{})}catch{}n.node=void 0,n.src=void 0,n.stream=void 0,n.ac=void 0}var oe=class oe{constructor(t,e=()=>{},i=Pt){this._getConn=t;this._onChange=e;this._command=i;this.active=!1;this.lastError="";this._sent=0;this._captureAnnounced=!1}setCommand(t){this._command=t,this._sub&&!Ie(this._sub.command,t)&&(this._sub=void 0)}hasGrantedBefore(){try{return typeof localStorage<"u"&&localStorage.getItem(oe._GRANT_KEY)==="1"}catch{return!1}}markGranted(){try{typeof localStorage<"u"&&localStorage.setItem(oe._GRANT_KEY,"1")}catch{}}async queryPermission(){try{return(await navigator.permissions?.query({name:"microphone"}))?.state??"unknown"}catch{return"unknown"}}get secure(){return typeof window<"u"&&window.isSecureContext===!0}stats(){let t=this._getConn();return{active:this.active,engaged:this.engaged,handler:this._sub!==void 0,sub:t!==void 0&&this._sub!==void 0&&this._sub.socket===t.socket,sent:this._sent}}get engaged(){return this.active||this._starting!==void 0}start(){if(this.active)return Promise.resolve();if(this._starting)return this._starting;let t={};this._run=t,this._sent=0,this._emit("ul_start");let e=this._start(t).finally(()=>{this._starting===e&&(this._starting=void 0,this._onChange())});return this._starting=e,this._onChange(),e}async _start(t){let e=this._getConn();if(!e){this._fail("\u043D\u0435\u0442 \u0441\u0432\u044F\u0437\u0438 \u0441 Home Assistant");return}if(!navigator.mediaDevices?.getUserMedia){this._fail("\u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D (\u043D\u0443\u0436\u0435\u043D HTTPS-origin)");return}let i={};this._startRes=i;let s=()=>this._run===t?!1:(xe(i),!0);try{let r=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!0,noiseSuppression:!0,autoGainControl:!0}});if(i.stream=r,s())return;this._capture(!0);let o=window.AudioContext||window.webkitAudioContext,c=new o;i.ac=c;let a=c.sampleRate;if(await this._subscribing?.catch(()=>{}),s())return;if(!this._validSub(e,a))try{await this._subscribe(e,a)}catch(h){if(!P(h))throw h;this._emit("ul_lost")}if(s()||(await c.audioWorklet.addModule(this._workletUrl()),s()))return;let u=new AudioWorkletNode(c,"eg-pcm-int16",{numberOfOutputs:0});i.node=u,u.port.onmessage=h=>{this._sendFrame(h.data,a,u)};let _=c.createMediaStreamSource(r);i.src=_,_.connect(u),this._startRes===i&&(this._startRes=void 0),this._ctx={ac:c,stream:r,node:u,src:_},this._emit("ul_on"),this.active=!0,this.lastError="",this.markGranted(),this._onChange()}catch(r){if(s())return;this._capture(!1),xe(i),this._fail(se(r))}}stop(){this.engaged&&this._emit("ul_stop"),this._capture(!1),this._run=void 0,this._starting=void 0,this._startRes&&xe(this._startRes),this._startRes=void 0;let t=this._ctx;if(this._ctx=void 0,t&&xe(t),this.active=!1,this._wUrl){try{URL.revokeObjectURL(this._wUrl)}catch{}this._wUrl=void 0}this._onChange()}_validSub(t,e){let i=this._sub;if(!(!i||!t.socket||i.socket!==t.socket||i.sampleRate!==e||!Ie(i.command,this._command)))return i}_subscribe(t,e){let i=this._command,s=(async()=>{try{let o={handlerId:(await t.sendMessagePromise({...i,sample_rate:e})).handler_id,sampleRate:e,socket:t.socket,command:i};return this._sub=o,this._emit("ul_sub"),o}finally{this._subscribing=void 0}})();return this._subscribing=s,s}_sendFrame(t,e,i){let s=this._getConn(),r=s?.socket;if(!s||!r||r.readyState!==1)return;let o=this._validSub(s,e);if(!o){this._subscribing||(this._emit("ul_resub"),this._subscribe(s,e).catch(a=>{P(a)?this._emit("ul_lost"):this._ctx?.node===i&&this._fail(se(a))}));return}let c=new Uint8Array(1+t.byteLength);c[0]=o.handlerId,c.set(new Uint8Array(t.buffer),1),r.send(c),this._sent++}_emit(t){try{this.onEvent?.(t)}catch{}}_capture(t){if(this._captureAnnounced!==t){this._captureAnnounced=t;try{this.onCapture?.(t)}catch{}}}_fail(t){this._emit("ul_err"),this.lastError=t,this.stop()}_workletUrl(){if(this._wUrl)return this._wUrl;let t=`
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
      registerProcessor("eg-pcm-int16", EgPcmInt16);`;return this._wUrl=URL.createObjectURL(new Blob([t],{type:"application/javascript"})),this._wUrl}};oe._GRANT_KEY="eg-intercom-mic-granted";var q=oe;var we="pending",Li="eg-test-call-guest",Ge="__egTestCallGuest";function ae(n){let t=window;n===void 0?delete t[Ge]:t[Ge]=n,window.dispatchEvent(new CustomEvent(Li,{detail:n}))}function We(){let n=window[Ge];return typeof n=="string"?n:void 0}var z="elektronny_gorod/test_call/",Hi="call_in_progress",C=class extends v{constructor(){super(...arguments);this._phase="idle";this._micActive=!1;this._subGen=0;this._mic=new q(()=>this.hass?.connection,()=>{this._micActive=this._mic.engaged});this._downlink=new W(()=>this.hass?.connection,()=>this.requestUpdate());this._diag=new G(()=>this._collectDiag(),e=>this.hass?.callService("system_log","write",{message:e,level:"info",logger:be}));this._onCall=()=>{!this._config||this._phase==="ringing"||this._phase==="active"||(this._downlink.prime(),this._id=void 0,this._reason=void 0,this._phase="ringing",ae(we),this._diagStart("call_tap"),this._conn?.addEventListener?.("ready",this._onReady),this._readyConn=this._conn,this._subscribe({type:z+"start",entity_id:this._config.call_state}))};this._onReady=()=>{this._diagEvent("ws_ready"),this._id&&(this._phase==="ringing"||this._phase==="active")&&this._subscribe({type:z+"resume",test_call_id:this._id})};this._hangup=()=>{this._id&&(this._diagEvent("hangup_tap"),this._sendHangup(this._id))};this._toggleMic=()=>{this._mic.engaged?this._mic.stop():this._mic.start()}}setConfig(e){if(!e?.call_state)throw new Error("eg-intercom-test-call-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'call_state'");this._config=e}getCardSize(){return 4}static getStubConfig(){return{call_state:""}}connectedCallback(){super.connectedCallback(),this._adopt()}willUpdate(e){e.has("hass")&&this._adopt()}disconnectedCallback(){super.disconnectedCallback(),(this._phase==="ringing"||this._phase==="active")&&(this._phase="idle"),this._subGen++,this._dropSub(),this._mic.stop(),this._downlink.dispose(),this._readyConn?.removeEventListener?.("ready",this._onReady),this._readyConn=void 0,We()===we&&ae(void 0),this._id=void 0,this._diagStop("removed")}_adopt(){let e=We();!e||e===we||this._phase!=="idle"||!this._conn||(this._id=e,this._phase="ringing",this._diagStart("resume_card"),this._conn.addEventListener?.("ready",this._onReady),this._readyConn=this._conn,this._subscribe({type:z+"resume",test_call_id:e}))}get _lang(){return B(this.hass)}get _conn(){return this.hass?.connection}async _subscribe(e){let i=this._conn;if(!i)return;let s=++this._subGen;this._dropSub();try{let r=await i.subscribeMessage(o=>this._onPhase(o,s),e,{resubscribe:!1});s!==this._subGen?Promise.resolve(r()).catch(()=>{}):this._unsub=r}catch(r){if(s!==this._subGen)return;this._onSubscribeError(r,e.type===z+"start")}}_dropSub(){let e=this._unsub;this._unsub=void 0,e&&Promise.resolve(e()).catch(()=>{})}_onSubscribeError(e,i){let s=re(e);this._diagEvent(`sub_err_${s}`),i&&s===Hi?this._finish("busy"):(i||!P(e))&&this._finish("ended")}_onPhase(e,i){if(!(i!==this._subGen||!e.test_call_id)){if(this._id===void 0)this._id=e.test_call_id,ae(e.test_call_id);else if(e.test_call_id!==this._id)return;switch(e.state){case"ringing":case"connecting":this._phase!=="active"&&(this._phase="ringing");break;case"active":this._phase!=="active"&&this._enterActive(e.test_call_id);break;default:this._finish("ended",e.reason)}}}_enterActive(e){this._phase="active",this._diagEvent("active"),this._downlink.setCommand({type:z+"guest_audio",test_call_id:e}),this._downlink.start(),this._mic.setCommand({type:z+"guest_mic",test_call_id:e}),this._mic.start()}_finish(e,i){this._subGen++,this._dropSub(),this._mic.stop(),this._downlink.stop(),this._readyConn?.removeEventListener?.("ready",this._onReady),this._readyConn=void 0,this._phase=e,this._reason=i,this._id=void 0,ae(void 0),this._diagStop(i?`end_${i}`:e)}_sendHangup(e){this._conn?.sendMessagePromise({type:z+"hangup",test_call_id:e}).catch(i=>this._diagEvent(`hangup_${re(i)}`))}_diagStart(e){this._downlink.onEvent=i=>this._diagEvent(i),this._mic.onEvent=i=>this._diagEvent(i),this._diag.start(e)}_diagEvent(e){this._diag.event(e)}_diagStop(e){this._diag.stop(e),this._downlink.onEvent=void 0,this._mic.onEvent=void 0}_collectDiag(){return{role:"guest",ph:this._phase,ua:ye(navigator.userAgent??""),dl:this._downlink.stats(),ul:this._mic.stats()}}_statusText(){let e=m(this._lang).testCall;switch(this._phase){case"ringing":return e.ringing;case"active":return e.active;case"ended":return this._reason==="preempted"?e.endedPreempted:e.ended;case"busy":return e.busy;default:return""}}_circle(e,i,s,r="",o=i){return l`
      <button class="circle ${r}" @click=${s} aria-label=${i}>
        <span class="ic"><eg-icon name=${e}></eg-icon></span>
        <small>${o}</small>
      </button>
    `}render(){let e=m(this._lang),i=e.testCall,s=this._phase==="ringing"||this._phase==="active",r=this._phase==="busy"?"error":this._phase==="idle"?"idle":this._phase;return l`
      <div class="card">
        <div class="head">
          <div class="ico"><eg-icon name="phone"></eg-icon></div>
          <div class="title">${i.title}</div>
          ${this._config?.name?l`<div class="name">${this._config.name}</div>`:p}
        </div>
        ${this._phase==="idle"?p:l`<div class="badge" style="--badge:${ne(r)}">
              <span class="dot"></span><span class="status">${this._statusText()}</span>
            </div>`}
        <div class="actions">
          ${s?l`
                ${this._phase==="active"?this._circle(this._micActive?"mic":"mic-off",this._micActive?e.action.micOff:e.action.micOn,this._toggleMic,"",i.mic):p}
                ${this._id?this._circle("phone-off",i.hangup,this._hangup,"reject"):p}
              `:this._circle("phone",i.call,this._onCall,"accept")}
        </div>
      </div>
    `}};C.styles=[E,x`
      :host {
        display: block;
      }
      .card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        padding: 24px 16px;
        box-sizing: border-box;
        border-radius: var(--eg-r-card);
        background: var(--eg-card);
        color: var(--eg-text);
        text-align: center;
      }
      .head {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
      }
      .ico {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--eg-primary-bg);
        color: var(--eg-primary);
      }
      .ico eg-icon {
        --eg-icon-size: 28px;
      }
      .title {
        font-size: 18px;
        font-weight: 600;
      }
      .name {
        font-size: 14px;
        color: var(--eg-text-2);
      }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 5px 12px;
        border-radius: var(--eg-r-full);
        font-size: 13px;
        font-weight: 600;
        color: var(--badge, var(--eg-text-2));
        background: color-mix(in srgb, var(--badge, var(--eg-text-2)) 18%, transparent);
      }
      .badge .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--badge, var(--eg-text-2));
      }
      .actions {
        display: flex;
        justify-content: center;
        gap: 28px;
      }
      .circle {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        border: none;
        background: none;
        cursor: pointer;
        color: var(--eg-text);
        font: inherit;
        padding: 0;
      }
      .circle .ic {
        width: 68px;
        height: 68px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--eg-elevated);
        color: var(--eg-text);
      }
      .circle .ic eg-icon {
        --eg-icon-size: 28px;
      }
      .circle small {
        font-size: 12px;
        font-weight: 500;
        color: var(--eg-text-2);
      }
      .circle.accept .ic {
        background: var(--eg-success);
        color: var(--eg-on-fill);
      }
      .circle.reject .ic {
        background: var(--eg-error);
        color: var(--eg-on-fill);
      }
    `],d([f({attribute:!1})],C.prototype,"hass",2),d([g()],C.prototype,"_config",2),d([g()],C.prototype,"_phase",2),d([g()],C.prototype,"_reason",2),d([g()],C.prototype,"_micActive",2),d([g()],C.prototype,"_id",2),C=d([k("eg-intercom-test-call-card")],C);window.customCards=window.customCards||[];window.customCards.push({type:"eg-intercom-test-call-card",name:"EG Intercom \u2014 Test call (guest) / \u042D\u0413 \u0414\u043E\u043C\u043E\u0444\u043E\u043D \u2014 \u0423\u0447\u0435\u0431\u043D\u044B\u0439 \u0432\u044B\u0437\u043E\u0432 (\u0433\u043E\u0441\u0442\u044C)",description:"Training call: this device plays the doorbell guest, other devices ring as for a real call. \u0423\u0447\u0435\u0431\u043D\u044B\u0439 \u0432\u044B\u0437\u043E\u0432: \u044D\u0442\u043E \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0430\u0435\u0442 \u0433\u043E\u0441\u0442\u044F \u0443 \u0434\u043E\u043C\u043E\u0444\u043E\u043D\u0430, \u043E\u0441\u0442\u0430\u043B\u044C\u043D\u044B\u0435 \u043F\u043E\u043B\u0443\u0447\u0430\u044E\u0442 \u0432\u044B\u0437\u043E\u0432 \u043A\u0430\u043A \u043D\u0430\u0441\u0442\u043E\u044F\u0449\u0438\u0439.",preview:!1});var Oi=new Set(["idle","ringing","connecting","active","ended","error"]);function Nt(n){return n&&Oi.has(n)?n:"idle"}var F={visible:!1,video:"none",actions:[],showOpen:!1,showTimer:!1,showAnswerWindow:!1,busy:!1,isError:!1};function Ut(n){switch(n){case"ringing":return{...F,visible:!0,video:"doorbell",actions:["reject","accept"],showOpen:!0,showAnswerWindow:!0};case"connecting":return{...F,visible:!0,video:"doorbell",actions:["cancel","connecting"],showOpen:!0,busy:!0};case"active":return{...F,visible:!0,video:"call",actions:["mic","sound","hangup"],showOpen:!0,showTimer:!0};case"error":return{...F,visible:!0,video:"none",actions:["retry","hangup"],showOpen:!0,isError:!0};case"ended":return{...F,visible:!0,video:"call",actions:["close"],showOpen:!0};default:return{...F}}}function zt(n,t){if(n==="call")return t.camera;if(n==="doorbell")return t.doorbell_camera??t.camera}function Di(n){try{let t=n.getVideoPlaybackQuality?.();return typeof t?.totalVideoFrames=="number"?t.totalVideoFrames:void 0}catch{return}}var Ni=2,Ui=1e3;function zi(n){let t=n&&typeof n=="object"&&"name"in n?n.name:void 0;return typeof t=="string"&&/^[A-Za-z]{1,40}$/.test(t)?t:"Error"}function Vt(n){if(n.querySelector("img"))return!0;for(let t of n.querySelectorAll("*"))if(t.shadowRoot&&Vt(t.shadowRoot))return!0;return!1}function ke(n){let t=[...n.querySelectorAll("video")];for(let e of n.querySelectorAll("*"))e.shadowRoot&&t.push(...ke(e.shadowRoot));return t}var qe=class{constructor(t=()=>{}){this._onEvent=t;this._last=new WeakMap}tick(t){let e=!1;for(let i of t){if(i.paused&&i.readyState>=Ni){i.muted=!0,this._onEvent("play_nudge");let c=a=>this._onEvent(`play_err_${zi(a)}`);try{let a=i.play();a&&typeof a.catch=="function"&&a.catch(c)}catch(a){c(a)}}let s=this._last.get(i),r=Di(i);if(this._last.set(i,{t:i.currentTime,f:r}),i.paused||s===void 0)continue;(r!==void 0&&s.f!==void 0&&(r>0||s.f>0)?r>s.f:i.currentTime>s.t)&&(e=!0)}return e}reset(){this._last=new WeakMap}},M=class extends v{constructor(){super(...arguments);this.uiLang="ru";this._provider="pending";this._watch=new qe(e=>this.dispatchEvent(new CustomEvent("video-diag",{detail:{name:e},bubbles:!0,composed:!0})));this._live=!1;this._measurable=!0}connectedCallback(){super.connectedCallback(),this._resolveProvider(),this._watchTimer=window.setInterval(()=>this._checkVideo(),Ui)}disconnectedCallback(){super.disconnectedCallback(),this._watchTimer&&clearInterval(this._watchTimer),this._watchTimer=void 0,this._setLive(!1,!0)}_checkVideo(){let e=this._provider==="ha"||this._provider==="webrtc",i=ke(this.renderRoot),s=i.length>0||!Vt(this.renderRoot);this._setLive(e&&this._watch.tick(i),s)}_setLive(e,i){e===this._live&&i===this._measurable||(this._live=e,this._measurable=i,this.dispatchEvent(new CustomEvent("video-live",{detail:{live:e,measurable:i},bubbles:!0,composed:!0})))}async _resolveProvider(){if(customElements.get("ha-camera-stream")){this._provider="ha";return}try{await window.loadCardHelpers?.()}catch{}customElements.get("ha-camera-stream")?this._provider="ha":customElements.get("webrtc-camera")?this._provider="webrtc":this._provider="none"}updated(e){e.has("entity")&&(this._watch.reset(),this._setLive(!1,!0)),this._provider==="webrtc"&&this._syncWebrtc(e)}_syncWebrtc(e){let i=this.renderRoot.querySelector("#webrtc-host");if(!(!i||!this.entity||!this.hass))if(e.has("entity")||e.has("_provider")||!this._webrtcEl){i.replaceChildren();let s=document.createElement("webrtc-camera");s.setConfig({entity:this.entity,muted:!0}),s.hass=this.hass,i.appendChild(s),this._webrtcEl=s}else this._webrtcEl.hass=this.hass}render(){let e=m(this.uiLang).video;if(!this.entity||!this.hass)return this._frame("video-off",e.noVideo);let i=this.hass.states[this.entity];if(!i)return this._frame("video-off",e.cameraUnavailable);switch(this._provider){case"pending":return this._frame("video-off",e.loading);case"ha":return l`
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
    `}};M.styles=x`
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
  `,d([f({attribute:!1})],M.prototype,"hass",2),d([f()],M.prototype,"entity",2),d([f()],M.prototype,"uiLang",2),d([g()],M.prototype,"_provider",2),M=d([k("eg-call-video")],M);var Vi=2;function ji(n){let t=n?.attributes?.supported_features;return typeof t=="number"&&(t&Vi)!==0}function Ii(n){return n?.attributes?.video_unavailable===!0}function jt(n){return n.ended?"ended":n.isError?"connection_lost":!n.cam||n.cam.state==="unavailable"?"camera_off":n.callCamera&&!ji(n.cam)?n.answered&&!Ii(n.cam)?"video_pending":"camera_off":"live"}function Fe(n){switch(n){case"video_pending":return"placeholder-pending";case"camera_off":return"placeholder-camera";case"connection_lost":return"placeholder-connection";case"ended":return"dimmed";default:return"video"}}function It(n){return Fe(n)==="video"}var $=class extends v{constructor(){super(...arguments);this.live=!1;this.soundOff=!1;this.stageState="live";this.audioBlocked=!1;this.uiLang="ru";this._videoLive=!1;this._videoMeasurable=!0;this._unmute=()=>{this.dispatchEvent(new CustomEvent("unmute",{bubbles:!0,composed:!0}))};this._onVideoLive=e=>{this._videoLive=e.detail.live,this._videoMeasurable=e.detail.measurable!==!1}}willUpdate(e){(e.has("entity")||Fe(this.stageState)!=="video")&&(this._videoLive=!1,this._videoMeasurable=!0)}render(){let e=m(this.uiLang),i=Fe(this.stageState);return i==="placeholder-pending"?l`${this._placeholder("loader-circle","muted",m(this.uiLang).video.loading,"")}${this._audioCta()}`:i==="placeholder-camera"?l`${this._placeholder("video-off","muted",e.stage.cameraOff.title,e.stage.cameraOff.sub)}${this._audioCta()}`:i==="placeholder-connection"?l`${this._placeholder("wifi-off","err",e.stage.connectionLost.title,e.stage.connectionLost.sub)}${this._audioCta()}`:l`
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
    `}_audioCta(){if(!this.audioBlocked)return p;let e=m(this.uiLang);return l`
      <button class="tap" @click=${this._unmute} aria-label=${e.stage.unmuteAria}></button>
      <span class="cta" aria-hidden="true">
        <eg-icon name="volume-x"></eg-icon>${e.stage.unmuteCta}
      </span>
    `}_placeholder(e,i,s,r){return l`
      <div class="fallback ${i}" role="img" aria-label=${s}>
        <eg-icon name=${e}></eg-icon>
        <span class="fb-title">${s}</span>
        ${r?l`<span class="fb-sub">${r}</span>`:p}
      </div>
    `}};$.styles=[E,x`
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
    `],d([f({attribute:!1})],$.prototype,"hass",2),d([f()],$.prototype,"entity",2),d([f({type:Boolean})],$.prototype,"live",2),d([f({type:Boolean})],$.prototype,"soundOff",2),d([f()],$.prototype,"stageState",2),d([f({type:Boolean})],$.prototype,"audioBlocked",2),d([f()],$.prototype,"uiLang",2),d([g()],$.prototype,"_videoLive",2),d([g()],$.prototype,"_videoMeasurable",2),$=d([k("eg-call-stage")],$);function Gt(n){return n<0?0:n>1?1:n}function Bi(n,t,e,i){let s=Math.max(1,e-i);return Gt((n-t-i/2)/s)}function Gi(n,t){return Gt(n/Math.max(1,t))}var Wi=.92,qi=800,Bt=68,A=class extends v{constructor(){super(...arguments);this.mode="hold";this.disabled=!1;this.label="";this.uiLang="ru";this.status="idle";this._progress=0;this._arming=!1;this._raf=0;this._holdStart=0;this._trackRect=null;this._knobW=Bt;this._holdTick=()=>{if(this._progress=Gi(performance.now()-this._holdStart,qi),this._progress>=1){this._commit();return}this._raf=requestAnimationFrame(this._holdTick)};this._onHoldDown=e=>{this.disabled||(e.target.setPointerCapture?.(e.pointerId),this._arming=!0,this._holdStart=performance.now(),this._raf=requestAnimationFrame(this._holdTick))};this._onHoldUp=()=>{this._progress<1&&this._reset()};this._onSlideDown=e=>{if(this.disabled)return;let i=e.currentTarget.closest(".track");this._trackRect=i?.getBoundingClientRect()??null;let s=i?.querySelector(".knob");this._knobW=s?.getBoundingClientRect().width||Bt,e.target.setPointerCapture?.(e.pointerId),this._arming=!0};this._onSlideMove=e=>{!this._arming||!this._trackRect||(this._progress=Bi(e.clientX,this._trackRect.left,this._trackRect.width,this._knobW))};this._onSlideUp=()=>{this._progress>=Wi?this._commit():this._reset()};this._onTap=()=>{this.disabled||this._fireOpen()}}get _ariaLabel(){return this.label||m(this.uiLang).open.labelDefault}disconnectedCallback(){super.disconnectedCallback(),this._reset()}updated(e){e.has("status")&&(this.status==="idle"||this.status==="error")&&(this._progress=0)}_fireOpen(){this.dispatchEvent(new CustomEvent("open",{bubbles:!0,composed:!0}))}_reset(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=0,this._trackRect=null}_commit(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=1,this._trackRect=null,this._fireOpen()}render(){let e=this.mode==="tap"?this._renderTap():this.mode==="slide"?this._renderSlide():this._renderHold();return l`
      <div class="wrap" style="--eg-prog:${this._vp()}">
        ${e}
        ${this._caption()}
      </div>
    `}_caption(){let e=m(this.uiLang).open,i="",s="";return this.status==="opened"?(i=e.captionOpened,s="st-opened"):this.status==="error"?(i=e.captionError,s="st-error"):this.status==="opening"?i="":this.mode==="slide"&&(i=e.captionSlideHint),l`<span class="caption ${s}">${i||l`&nbsp;`}</span>`}_labelText(){let e=m(this.uiLang).open;return this.status==="opened"?e.opened:this.status==="opening"?e.opening:this.mode==="slide"?e.slide:e.hold}_barIcon(){return this.status==="opening"?"loader-circle":this.status==="opened"?"lock-open":"key-round"}_knobIcon(){return this.status==="opening"?"loader-circle":"key-round"}_vp(){return this.status==="opening"||this.status==="opened"?1:this._progress}_statusClass(){return this.status==="opened"?"st-opened":this.status==="opening"?"st-opening":this.status==="error"?"st-error":""}_renderTap(){return l`
      <button class="pill tap ${this._statusClass()}" ?disabled=${this.disabled} @click=${this._onTap}
              aria-label=${this._ariaLabel}>
        <div class="fill"></div>
        <span class="content"><eg-icon name=${this._barIcon()}></eg-icon>${this._labelText()}</span>
      </button>
    `}_renderHold(){return l`
      <button
        class="pill hold ${this._arming?"arming":""} ${this._statusClass()}"
        ?disabled=${this.disabled}
        aria-label="${this._ariaLabel} ${m(this.uiLang).open.holdAriaSuffix}"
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
    `}};A.styles=[E,x`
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
    `],d([f()],A.prototype,"mode",2),d([f({type:Boolean})],A.prototype,"disabled",2),d([f()],A.prototype,"label",2),d([f()],A.prototype,"uiLang",2),d([f()],A.prototype,"status",2),d([g()],A.prototype,"_progress",2),d([g()],A.prototype,"_arming",2),A=d([k("eg-open-control")],A);var Fi=new Set(["slide","hold","tap"]);function Wt(n,t){return n&&Fi.has(n)?n:t?"slide":"hold"}function qt(){return typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(pointer: coarse)").matches}var Ki=["media","call"],Yi=500,Xi=["pause","playing","waiting","stalled","error","emptied"],$e=new Set(["ringing","connecting","active","error"]),Ji=6e3,Qi=3e3,Ft=3e4,Zi=2500,y=class extends v{constructor(){super();this._config={};this._muted=!1;this._audioBlocked=!1;this._compactVideoLive=!1;this._micActive=!1;this._micPerm="unknown";this._openStatus="idle";this._now=Date.now();this._ringingSince=0;this._errDismissed=new Set;this._endedEntity="";this._endedDuration="";this._doorbells=[];this._openAction="hold";this._prevKey="";this._detached=!1;this._activeGen=0;this._prevPhases=new Map;this._mic=new q(()=>this.hass?.connection,()=>{this._micActive=this._mic.engaged,this.requestUpdate()});this._diag=new G(()=>this._collectDiag(),e=>this.hass?.callService("system_log","write",{message:e,level:"info",logger:be}));this._diagVideos=new WeakSet;this._downlink=new W(()=>this.hass?.connection,()=>{this._audioBlocked=this._downlink.blocked,this.requestUpdate()});this._clearEnded=()=>{this._endedHide&&(clearTimeout(this._endedHide),this._endedHide=void 0),this._endedEntity="",this.requestUpdate()};this._unmute=()=>{this._downlink.prime(),this._muted=!1,this._downlink.setMuted(!1)};this._answer=()=>{this._config.layout!=="compact"&&this._downlink.prime(),this._diagStart("answer_tap"),this.hass?.callService("elektronny_gorod","answer")};this._hangup=()=>{this._diagEvent("hangup_tap"),this.hass?.callService("elektronny_gorod","hangup")};this._toggleMute=()=>{this._downlink.prime(),this._muted=!this._muted,this._downlink.setMuted(this._muted)};this._toggleMic=async()=>{this._mic.engaged?this._mic.stop():await this._mic.start(),this._micPerm=await this._mic.queryPermission()};this._open=async()=>{let e=this._active?.lock;if(!(!e||!this.hass)){this._openStatus="opening";try{await this.hass.callService("lock","unlock",{entity_id:e}),this._openStatus="opened"}catch{this._openStatus="error"}this._openReset&&clearTimeout(this._openReset),this._openReset=window.setTimeout(()=>{this._openStatus="idle",this.requestUpdate()},Qi)}};this._dismiss=()=>{this.dispatchEvent(new CustomEvent("eg-dismiss",{bubbles:!0,composed:!0}))};this._retry=()=>{this._answer()};this._onCompactVideoLive=e=>{this._compactVideoLive=e.detail.live,this._onDiagVideoLive(e)};this._onDiagWsReady=()=>this._diagEvent("ws_ready");this._onDiagWsDisconnected=()=>this._diagEvent("ws_disconnected");this._onDiagVisibility=()=>this._diagEvent(`vis_${document.visibilityState}`);this._onDiagPageHide=()=>this._diagStop("pagehide");this._onDiagVideoLive=e=>{this._diagEvent(e.detail.live?"video_live":"video_stall")};this._onDiagVideo=e=>{this._diagEvent(e.detail.name)};this._mic.onCapture=e=>this._downlink.setCapture(e)}setConfig(e){let i=e?.doorbells??(e?.call_state?[{call_state:e.call_state,doorbell_camera:e.doorbell_camera,lock:e.lock,name:e.name,address:e.address}]:[]);if(!i.length||i.some(r=>!r.call_state))throw new Error("eg-intercom-call-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'doorbells' (\u0441 call_state) \u0438\u043B\u0438 'call_state'");let s=e.guest_audio_route??"media";if(!Ki.includes(s))throw new Error("eg-intercom-call-card: guest_audio_route \u2014 'media' \u0438\u043B\u0438 'call'");this._config=e,this._doorbells=i,this._downlink.setRoute(s),e.diagnostics===!1?this._diagStop("",!1):typeof window<"u"&&Rt(),this._openAction=Wt(e.open_action,qt())}getCardSize(){return 8}static getStubConfig(){return{camera:"",doorbells:[{call_state:"",doorbell_camera:"",lock:""}]}}connectedCallback(){super.connectedCallback(),this._detached&&(this._detached=!1,this._endedEntity&&this._clearEnded(),this._prevKey="",this._syncPhase(!0))}disconnectedCallback(){super.disconnectedCallback(),this._detached=!0,this._activeGen++,this._diagStop("card_removed"),this._mic.stop(),this._downlink.dispose(),this._stopTick(),this._errHide&&clearTimeout(this._errHide),this._openReset&&clearTimeout(this._openReset),this._endedHide&&clearTimeout(this._endedHide)}_phaseOf(e){let i=this.hass?.states[e.call_state]?.state;return Nt(i)}get _active(){let e=this._doorbells.find(i=>$e.has(this._phaseOf(i))&&!this._errDismissed.has(i.call_state));if(e)return e;if(this._endedEntity)return this._doorbells.find(i=>i.call_state===this._endedEntity)}get _phase(){let e=this._active;if(!e)return"idle";let i=this._phaseOf(e);return $e.has(i)?i:e.call_state===this._endedEntity?"ended":"idle"}get _intercomName(){let e=this._active;if(e?.name)return e.name;let s=(e?this.hass?.states[e.call_state]?.attributes:void 0)?.intercom_name;return(typeof s=="string"?s.replace(/\s+/g," ").trim():"")||this._config.name||m(this._lang).nameFallback}get _address(){return this._active?.address??this._config.address??""}get _lang(){return B(this.hass)}get _startedAtMs(){let e=this._active,i=e?this.hass?.states[e.call_state]?.attributes?.started_at:void 0;if(typeof i!="string")return;let s=Date.parse(i);return Number.isNaN(s)?void 0:s}willUpdate(e){if(e.has("hass")){for(let i of this._doorbells){let s=this._phaseOf(i),r=this._prevPhases.get(i.call_state);this._prevPhases.set(i.call_state,s),this._errDismissed.has(i.call_state)&&s!=="error"&&this._errDismissed.delete(i.call_state),s==="ended"&&r!==void 0&&$e.has(r)&&r!=="error"&&!this._detached&&this._enterEnded(i),this._endedEntity===i.call_state&&$e.has(s)&&this._clearEnded()}this._detached||this._syncPhase(!1)}}_syncPhase(e){let i=this._active,s=i?`${i.call_state}|${this._phase}`:"idle";s!==this._prevKey&&(this._prevKey=s,this._onPhase(this._phase,i,e))}_enterEnded(e){this._endedDuration=this._durationOf(e),this._endedEntity=e.call_state,this._endedHide&&clearTimeout(this._endedHide),this._endedHide=window.setTimeout(()=>this._clearEnded(),Zi)}_durationOf(e){let i=this.hass?.states[e.call_state]?.attributes?.started_at;if(typeof i!="string")return"";let s=Date.parse(i);return Number.isNaN(s)?"":this._mmss(Math.max(0,Math.floor((Date.now()-s)/1e3)))}_onPhase(e,i,s=!1){e==="active"?this._diagStart("phase_active"):e==="connecting"?this._diagEvent("phase_connecting"):e!=="ringing"&&this._diagStop(`phase_${e}`),e==="active"?this._enterActive(s):e==="ringing"?(this._ringingSince=Date.now(),this._startTick()):this._exitActive(),e==="error"&&i&&this._scheduleErrDismiss(i.call_state),(e==="idle"||e==="ringing")&&(this._openStatus="idle")}async _enterActive(e=!1){let i=++this._activeGen,s=()=>i===this._activeGen&&this.isConnected&&this._phase==="active";if(e||(this._muted=!1),this._config.layout!=="compact"&&(this._downlink.setMuted(this._muted),this._downlink.start()),this._startTick(),this._config.mic===!1||(this._micPerm=await this._mic.queryPermission(),!s()))return;if(this._config.mic_autostart!==!1&&Ot(this._micPerm,this._mic.secure,this._mic.hasGrantedBefore())){if(await this._mic.start(),!s())return;this._micPerm=await this._mic.queryPermission()}}_exitActive(){this._activeGen++,this._mic.stop(),this._downlink.stop(),this._stopTick(),this._audioBlocked=!1}_startTick(){this._stopTick(),this._now=Date.now(),this._tick=window.setInterval(()=>{this._now=Date.now()},1e3)}_stopTick(){this._tick&&(clearInterval(this._tick),this._tick=void 0)}_scheduleErrDismiss(e){this._errHide&&clearTimeout(this._errHide),this._errHide=window.setTimeout(()=>{this._errDismissed=new Set(this._errDismissed).add(e),this.requestUpdate()},Ji)}_timerText(){let e=this._startedAtMs;if(e===void 0)return"";let i=Math.max(0,Math.floor((this._now-e)/1e3));return this._mmss(i)}_mmss(e){let i=String(Math.floor(e/60)).padStart(2,"0"),s=String(e%60).padStart(2,"0");return`${i}:${s}`}_answerWindow(){if(!this._ringingSince)return{text:"",fraction:0};let e=Math.max(0,Ft-(this._now-this._ringingSince)),i=Math.ceil(e/1e3);return{text:`${Math.floor(i/60)}:${String(i%60).padStart(2,"0")}`,fraction:e/Ft}}_stageState(e,i,s){return jt({ended:s==="ended",isError:e.isError,callCamera:i!==void 0&&i===this._config.camera,answered:s==="active",cam:i?this.hass?.states[i]:void 0})}get _micBanner(){return this._config.mic===!1||this._phase!=="active"||this._micActive?"none":Dt(this._mic.secure,this._micPerm,this._mic.hasGrantedBefore())}get _micBlocked(){return!this._mic.secure||this._micPerm==="denied"}render(){let e=this._active;if(!e)return this._renderIdle();let i=this._phase,s=Ut(i),r=zt(s.video,{camera:this._config.camera,doorbell_camera:e.doorbell_camera});if(this._config.layout==="compact")return this._renderCompact(e,i,s,r);let o=this._stageState(s,r,i);return l`
      <ha-card class="phase-${i}">
        <div class="content">
          ${this._renderHeader()}
          ${this._renderStatus(s,i)}
          <div class="stage">
            <eg-call-stage
              .hass=${this.hass}
              .uiLang=${this._lang}
              .entity=${r}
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
            ${(()=>{let c=this._micBanner;return c!=="none"?this._renderMicBanner(c):p})()}
            <div class="open-area">
              ${s.showOpen?this._renderOpen():p}
            </div>
            ${this._renderActions(s)}
          </div>
        </div>
      </ha-card>
    `}_renderHeader(){let e=this._address;return l`
      <header>
        <div class="hgroup">
          <span class="name" title=${this._intercomName}>${this._intercomName}</span>
          ${e?l`<span class="addr">${e}</span>`:p}
        </div>
        <button class="close" @click=${this._dismiss} aria-label=${m(this._lang).minimize}>
          <eg-icon name="x"></eg-icon>
        </button>
      </header>
    `}_renderStatus(e,i){let s=e.showTimer&&this._config.timer!=="off",r=e.showAnswerWindow?this._answerWindow():null;return l`
      <div class="statusrow">
        <div class="strow">
          <span class="badge" style="--badge:${ne(i)}">
            <span class="dot" aria-hidden="true"></span>
            <span>${m(this._lang).status[i]??""}</span>
          </span>
          ${r?l`<span class="countdown"><eg-icon name="timer"></eg-icon>${r.text}</span>`:s?l`<span class="timer">${this._timerText()}</span>`:i==="ended"&&this._endedDuration?l`<span class="timer ended-dur">${this._endedDuration}</span>`:p}
        </div>
        ${r?l`<div class="window"><div class="fill" style="width:${r.fraction*100}%"></div></div>`:p}
      </div>
    `}_doorbellNames(){return this._doorbells.map(e=>{let i=this.hass?.states[e.call_state]?.attributes?.intercom_name;return e.name??(typeof i=="string"?i:"")}).filter(Boolean)}_renderIdle(){let e=this._doorbellNames();return l`
      <ha-card class="idle">
        <div class="idle-box" role="status">
          <div class="idle-ico"><eg-icon name="door-closed"></eg-icon></div>
          <div class="idle-title">${this._config.idle_text??m(this._lang).idle.title}</div>
          <div class="idle-sub">${m(this._lang).idle.sub}</div>
          ${e.length?l`<div class="idle-chips">
                ${e.map(i=>l`<span class="chip"><eg-icon name="door-open"></eg-icon>${i}</span>`)}
              </div>`:p}
        </div>
      </ha-card>
    `}_renderCompact(e,i,s,r){let o=this._stageState(s,r,i);return l`
      <ha-card class="compact phase-${i}">
        <div class="cx-thumb">
          ${It(o)?l`<eg-call-video
                .hass=${this.hass}
                .entity=${r}
                @video-live=${this._onCompactVideoLive}
                @video-diag=${this._onDiagVideo}
              ></eg-call-video>`:p}
          ${o==="live"&&this._compactVideoLive?l`<span class="cx-live">LIVE</span>`:p}
        </div>
        <div class="cx-info">
          <span class="cx-name" title=${this._intercomName}>${this._intercomName}</span>
          <span class="cx-status" style="--badge:${ne(i)}">
            <span class="cx-dot" aria-hidden="true"></span>
            <span>${this._compactStatus(i)}</span>
          </span>
        </div>
        <div class="cx-btns">
          ${s.showOpen&&e.lock?this._quickBtn("key-round",m(this._lang).open.slide,this._open,"q-open"):p}
          ${s.actions.map(c=>this._quickAction(c))}
        </div>
      </ha-card>
    `}get _diagEnabled(){return this._config.diagnostics!==!1}_diagStart(e){if(this._diagEnabled){if(!this._diag.running){this._downlink.onEvent=s=>this._diagEvent(s),this._mic.onEvent=s=>this._diagEvent(s);let i=this.hass?.connection;i?.addEventListener?.("ready",this._onDiagWsReady),i?.addEventListener?.("disconnected",this._onDiagWsDisconnected),this._diagConn=i,document.addEventListener("visibilitychange",this._onDiagVisibility),window.addEventListener("pagehide",this._onDiagPageHide)}this._diag.start(e)}}_diagEvent(e){this._diagEnabled&&this._diag.event(e)}_diagStop(e,i=!0){if(!i)this._diag.cancel();else if(this._diag.running)this._diag.stop(e);else return;this._downlink.onEvent=void 0,this._mic.onEvent=void 0,this._diagConn?.removeEventListener?.("ready",this._onDiagWsReady),this._diagConn?.removeEventListener?.("disconnected",this._onDiagWsDisconnected),this._diagConn=void 0,document.removeEventListener("visibilitychange",this._onDiagVisibility),window.removeEventListener("pagehide",this._onDiagPageHide)}async _collectDiag(){let e=this.shadowRoot,i=e?ke(e):[];for(let r of i){if(this._diagVideos.has(r))continue;this._diagVideos.add(r);let o=je(r);for(let c of Xi)r.addEventListener(c,()=>this._diagEvent(`v_${c}_${o}`))}let s;for(let r of i){let o=Tt(r);if(o){s={conn:o.connectionState,ice:o.iceConnectionState};try{let c=await Promise.race([o.getStats(),new Promise(a=>setTimeout(()=>a(void 0),Yi))]);c&&Object.assign(s,$t(c.values()))}catch{s.stats_error=!0}break}}return{ph:this._phase,vis:document.visibilityState,ua:ye(navigator.userAgent??""),stream:e?Ct(e):[],video:i.map(Et),rtc:s,dl:this._downlink.stats(),ul:this._mic.stats()}}_quickAction(e){let i=m(this._lang).action;switch(e){case"accept":return this._quickBtn("phone",i.accept,this._answer,"q-accept");case"reject":case"cancel":case"hangup":return this._quickBtn("phone-off",i.hangup,this._hangup,"q-reject");case"close":return this._quickBtn("x",i.close,this._clearEnded,"");default:return p}}_quickBtn(e,i,s,r){return l`
      <button class="q-btn ${r}" @click=${s} aria-label=${i}>
        <eg-icon name=${e}></eg-icon>
      </button>
    `}_compactStatus(e){let i=m(this._lang).compact;return e==="ringing"?`${i.call} \xB7 ${this._answerWindow().text}`:e==="active"?`${i.talk} \xB7 ${this._timerText()}`:e==="connecting"?i.connecting:e==="ended"?this._endedDuration?`${i.ended} \xB7 ${this._endedDuration}`:i.ended:e==="error"?i.error:""}_renderMicBanner(e){let i=m(this._lang).micBanner[e];return l`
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
    `}_circle(e,i,s,r=""){return l`
      <button class="circle ${r}" @click=${s} aria-label=${i}>
        <span class="ic"><eg-icon name=${e}></eg-icon></span>
        <small>${i}</small>
      </button>
    `}_renderActions(e){return l`<div class="actions">${e.actions.map(i=>this._renderAction(i))}</div>`}_renderAction(e){let i=m(this._lang).action;switch(e){case"accept":return this._circle("phone",i.accept,this._answer,"accept");case"reject":return this._circle("phone-off",i.reject,this._hangup,"reject");case"cancel":return this._circle("phone-off",i.cancel,this._hangup,"reject");case"connecting":return this._spinnerBtn(i.connecting);case"mic":return this._config.mic===!1?p:this._renderMic();case"sound":return this._audioBlocked?this._circle("volume-x",i.soundOff,this._unmute,"warn"):this._circle(this._muted?"volume-x":"volume-2",i.sound,this._toggleMute);case"hangup":return this._circle("phone-off",i.hangup,this._hangup,"reject");case"retry":return this._circle("refresh-cw",i.retry,this._retry,"retry");case"close":return this._circle("x",i.close,this._clearEnded);default:return p}}_spinnerBtn(e){return l`
      <div class="circle spinner-btn" role="status" aria-label=${e} aria-busy="true">
        <span class="ic"><eg-icon class="spin" name="loader-circle"></eg-icon></span>
        <small>${e}</small>
      </div>
    `}_renderMic(){let e=m(this._lang).action;if(this._micBlocked)return this._circle("mic-off",e.micNoAccess,this._toggleMic,"mic-blocked");let i=this._micActive?"mic":"mic-off",s=this._micActive?e.micOff:e.micOn;return l`<button class="circle" @click=${this._toggleMic} aria-label=${s}>
      <span class="ic"><eg-icon name=${i}></eg-icon></span><small>${e.mic}</small>
    </button>`}};y.styles=[E,x`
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
    `],d([f({attribute:!1})],y.prototype,"hass",2),d([g()],y.prototype,"_config",2),d([g()],y.prototype,"_muted",2),d([g()],y.prototype,"_audioBlocked",2),d([g()],y.prototype,"_compactVideoLive",2),d([g()],y.prototype,"_micActive",2),d([g()],y.prototype,"_micPerm",2),d([g()],y.prototype,"_openStatus",2),d([g()],y.prototype,"_now",2),d([g()],y.prototype,"_ringingSince",2),d([g()],y.prototype,"_errDismissed",2),d([g()],y.prototype,"_endedEntity",2),d([g()],y.prototype,"_endedDuration",2),y=d([k("eg-intercom-call-card")],y);window.customCards=window.customCards||[];window.customCards.push({type:"eg-intercom-call-card",name:"EG Intercom \u2014 Call screen / \u042D\u0413 \u0414\u043E\u043C\u043E\u0444\u043E\u043D \u2014 \u042D\u043A\u0440\u0430\u043D \u0432\u044B\u0437\u043E\u0432\u0430",description:"Doorbell incoming call & talk: video+audio, open door, accept/hang up, mic \u2014 one card for all intercoms. \u0412\u0445\u043E\u0434\u044F\u0449\u0438\u0439 \u0432\u044B\u0437\u043E\u0432 \u0438 \u0440\u0430\u0437\u0433\u043E\u0432\u043E\u0440 \u0441 \u0434\u043E\u043C\u043E\u0444\u043E\u043D\u043E\u043C: \u0432\u0438\u0434\u0435\u043E+\u0437\u0432\u0443\u043A, \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C, \u043F\u0440\u0438\u043D\u044F\u0442\u044C/\u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C, \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D.",preview:!1});export{y as EgIntercomCallCard};
