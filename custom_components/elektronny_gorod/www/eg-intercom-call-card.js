/* eg-intercom-call-card — собранный бандл. Источник: frontend/src/. Не редактировать вручную. */
var jt=Object.defineProperty;var Bt=Object.getOwnPropertyDescriptor;var d=(n,e,t,i)=>{for(var s=i>1?void 0:i?Bt(e,t):e,r=n.length-1,o;r>=0;r--)(o=n[r])&&(s=(i?o(e,t,s):o(s))||s);return i&&s&&jt(e,t,s),s};var Z=globalThis,ee=Z.ShadowRoot&&(Z.ShadyCSS===void 0||Z.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,_e=Symbol(),ze=new WeakMap,j=class{constructor(e,t,i){if(this._$cssResult$=!0,i!==_e)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(ee&&e===void 0){let i=t!==void 0&&t.length===1;i&&(e=ze.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),i&&ze.set(t,e))}return e}toString(){return this.cssText}},Ve=n=>new j(typeof n=="string"?n:n+"",void 0,_e),x=(n,...e)=>{let t=n.length===1?n[0]:e.reduce((i,s,r)=>i+(o=>{if(o._$cssResult$===!0)return o.cssText;if(typeof o=="number")return o;throw Error("Value passed to 'css' function must be a 'css' function result: "+o+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(s)+n[r+1],n[0]);return new j(t,n,_e)},Ie=(n,e)=>{if(ee)n.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let i=document.createElement("style"),s=Z.litNonce;s!==void 0&&i.setAttribute("nonce",s),i.textContent=t.cssText,n.appendChild(i)}},ve=ee?n=>n:n=>n instanceof CSSStyleSheet?(e=>{let t="";for(let i of e.cssRules)t+=i.cssText;return Ve(t)})(n):n;var{is:Wt,defineProperty:qt,getOwnPropertyDescriptor:Ft,getOwnPropertyNames:Gt,getOwnPropertySymbols:Kt,getPrototypeOf:Yt}=Object,te=globalThis,je=te.trustedTypes,Xt=je?je.emptyScript:"",Jt=te.reactiveElementPolyfillSupport,B=(n,e)=>n,W={toAttribute(n,e){switch(e){case Boolean:n=n?Xt:null;break;case Object:case Array:n=n==null?n:JSON.stringify(n)}return n},fromAttribute(n,e){let t=n;switch(e){case Boolean:t=n!==null;break;case Number:t=n===null?null:Number(n);break;case Object:case Array:try{t=JSON.parse(n)}catch{t=null}}return t}},ie=(n,e)=>!Wt(n,e),Be={attribute:!0,type:String,converter:W,reflect:!1,useDefault:!1,hasChanged:ie};Symbol.metadata??=Symbol("metadata"),te.litPropertyMetadata??=new WeakMap;var C=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=Be){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let i=Symbol(),s=this.getPropertyDescriptor(e,i,t);s!==void 0&&qt(this.prototype,e,s)}}static getPropertyDescriptor(e,t,i){let{get:s,set:r}=Ft(this.prototype,e)??{get(){return this[t]},set(o){this[t]=o}};return{get:s,set(o){let c=s?.call(this);r?.call(this,o),this.requestUpdate(e,c,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??Be}static _$Ei(){if(this.hasOwnProperty(B("elementProperties")))return;let e=Yt(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(B("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(B("properties"))){let t=this.properties,i=[...Gt(t),...Kt(t)];for(let s of i)this.createProperty(s,t[s])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[i,s]of t)this.elementProperties.set(i,s)}this._$Eh=new Map;for(let[t,i]of this.elementProperties){let s=this._$Eu(t,i);s!==void 0&&this._$Eh.set(s,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let i=new Set(e.flat(1/0).reverse());for(let s of i)t.unshift(ve(s))}else e!==void 0&&t.push(ve(e));return t}static _$Eu(e,t){let i=t.attribute;return i===!1?void 0:typeof i=="string"?i:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let i of t.keys())this.hasOwnProperty(i)&&(e.set(i,this[i]),delete this[i]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return Ie(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,i){this._$AK(e,i)}_$ET(e,t){let i=this.constructor.elementProperties.get(e),s=this.constructor._$Eu(e,i);if(s!==void 0&&i.reflect===!0){let r=(i.converter?.toAttribute!==void 0?i.converter:W).toAttribute(t,i.type);this._$Em=e,r==null?this.removeAttribute(s):this.setAttribute(s,r),this._$Em=null}}_$AK(e,t){let i=this.constructor,s=i._$Eh.get(e);if(s!==void 0&&this._$Em!==s){let r=i.getPropertyOptions(s),o=typeof r.converter=="function"?{fromAttribute:r.converter}:r.converter?.fromAttribute!==void 0?r.converter:W;this._$Em=s;let c=o.fromAttribute(t,r.type);this[s]=c??this._$Ej?.get(s)??c,this._$Em=null}}requestUpdate(e,t,i,s=!1,r){if(e!==void 0){let o=this.constructor;if(s===!1&&(r=this[e]),i??=o.getPropertyOptions(e),!((i.hasChanged??ie)(r,t)||i.useDefault&&i.reflect&&r===this._$Ej?.get(e)&&!this.hasAttribute(o._$Eu(e,i))))return;this.C(e,t,i)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:i,reflect:s,wrapped:r},o){i&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,o??t??this[e]),r!==!0||o!==void 0)||(this._$AL.has(e)||(this.hasUpdated||i||(t=void 0),this._$AL.set(e,t)),s===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[s,r]of this._$Ep)this[s]=r;this._$Ep=void 0}let i=this.constructor.elementProperties;if(i.size>0)for(let[s,r]of i){let{wrapped:o}=r,c=this[s];o!==!0||this._$AL.has(s)||c===void 0||this.C(s,void 0,r,c)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(i=>i.hostUpdate?.()),this.update(t)):this._$EM()}catch(i){throw e=!1,this._$EM(),i}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};C.elementStyles=[],C.shadowRootOptions={mode:"open"},C[B("elementProperties")]=new Map,C[B("finalized")]=new Map,Jt?.({ReactiveElement:C}),(te.reactiveElementVersions??=[]).push("2.1.2");var Se=globalThis,We=n=>n,ne=Se.trustedTypes,qe=ne?ne.createPolicy("lit-html",{createHTML:n=>n}):void 0,Je="$lit$",P=`lit$${Math.random().toFixed(9).slice(2)}$`,Qe="?"+P,Qt=`<${Qe}>`,O=document,F=()=>O.createComment(""),G=n=>n===null||typeof n!="object"&&typeof n!="function",Ae=Array.isArray,Zt=n=>Ae(n)||typeof n?.[Symbol.iterator]=="function",be=`[ 	
\f\r]`,q=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,Fe=/-->/g,Ge=/>/g,L=RegExp(`>|${be}(?:([^\\s"'>=/]+)(${be}*=${be}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Ke=/'/g,Ye=/"/g,Ze=/^(?:script|style|textarea|title)$/i,Ce=n=>(e,...t)=>({_$litType$:n,strings:e,values:t}),l=Ce(1),Ji=Ce(2),Qi=Ce(3),E=Symbol.for("lit-noChange"),u=Symbol.for("lit-nothing"),Xe=new WeakMap,H=O.createTreeWalker(O,129);function et(n,e){if(!Ae(n)||!n.hasOwnProperty("raw"))throw Error("invalid template strings array");return qe!==void 0?qe.createHTML(e):e}var ei=(n,e)=>{let t=n.length-1,i=[],s,r=e===2?"<svg>":e===3?"<math>":"",o=q;for(let c=0;c<t;c++){let a=n[c],p,f,h=-1,v=0;for(;v<a.length&&(o.lastIndex=v,f=o.exec(a),f!==null);)v=o.lastIndex,o===q?f[1]==="!--"?o=Fe:f[1]!==void 0?o=Ge:f[2]!==void 0?(Ze.test(f[2])&&(s=RegExp("</"+f[2],"g")),o=L):f[3]!==void 0&&(o=L):o===L?f[0]===">"?(o=s??q,h=-1):f[1]===void 0?h=-2:(h=o.lastIndex-f[2].length,p=f[1],o=f[3]===void 0?L:f[3]==='"'?Ye:Ke):o===Ye||o===Ke?o=L:o===Fe||o===Ge?o=q:(o=L,s=void 0);let w=o===L&&n[c+1].startsWith("/>")?" ":"";r+=o===q?a+Qt:h>=0?(i.push(p),a.slice(0,h)+Je+a.slice(h)+P+w):a+P+(h===-2?c:w)}return[et(n,r+(n[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),i]},K=class n{constructor({strings:e,_$litType$:t},i){let s;this.parts=[];let r=0,o=0,c=e.length-1,a=this.parts,[p,f]=ei(e,t);if(this.el=n.createElement(p,i),H.currentNode=this.el.content,t===2||t===3){let h=this.el.content.firstChild;h.replaceWith(...h.childNodes)}for(;(s=H.nextNode())!==null&&a.length<c;){if(s.nodeType===1){if(s.hasAttributes())for(let h of s.getAttributeNames())if(h.endsWith(Je)){let v=f[o++],w=s.getAttribute(h).split(P),T=/([.?@])?(.*)/.exec(v);a.push({type:1,index:r,name:T[2],strings:w,ctor:T[1]==="."?xe:T[1]==="?"?we:T[1]==="@"?ke:z}),s.removeAttribute(h)}else h.startsWith(P)&&(a.push({type:6,index:r}),s.removeAttribute(h));if(Ze.test(s.tagName)){let h=s.textContent.split(P),v=h.length-1;if(v>0){s.textContent=ne?ne.emptyScript:"";for(let w=0;w<v;w++)s.append(h[w],F()),H.nextNode(),a.push({type:2,index:++r});s.append(h[v],F())}}}else if(s.nodeType===8)if(s.data===Qe)a.push({type:2,index:r});else{let h=-1;for(;(h=s.data.indexOf(P,h+1))!==-1;)a.push({type:7,index:r}),h+=P.length-1}r++}}static createElement(e,t){let i=O.createElement("template");return i.innerHTML=e,i}};function U(n,e,t=n,i){if(e===E)return e;let s=i!==void 0?t._$Co?.[i]:t._$Cl,r=G(e)?void 0:e._$litDirective$;return s?.constructor!==r&&(s?._$AO?.(!1),r===void 0?s=void 0:(s=new r(n),s._$AT(n,t,i)),i!==void 0?(t._$Co??=[])[i]=s:t._$Cl=s),s!==void 0&&(e=U(n,s._$AS(n,e.values),s,i)),e}var ye=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:i}=this._$AD,s=(e?.creationScope??O).importNode(t,!0);H.currentNode=s;let r=H.nextNode(),o=0,c=0,a=i[0];for(;a!==void 0;){if(o===a.index){let p;a.type===2?p=new Y(r,r.nextSibling,this,e):a.type===1?p=new a.ctor(r,a.name,a.strings,this,e):a.type===6&&(p=new $e(r,this,e)),this._$AV.push(p),a=i[++c]}o!==a?.index&&(r=H.nextNode(),o++)}return H.currentNode=O,s}p(e){let t=0;for(let i of this._$AV)i!==void 0&&(i.strings!==void 0?(i._$AI(e,i,t),t+=i.strings.length-2):i._$AI(e[t])),t++}},Y=class n{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,i,s){this.type=2,this._$AH=u,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=i,this.options=s,this._$Cv=s?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=U(this,e,t),G(e)?e===u||e==null||e===""?(this._$AH!==u&&this._$AR(),this._$AH=u):e!==this._$AH&&e!==E&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):Zt(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==u&&G(this._$AH)?this._$AA.nextSibling.data=e:this.T(O.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:i}=e,s=typeof i=="number"?this._$AC(e):(i.el===void 0&&(i.el=K.createElement(et(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===s)this._$AH.p(t);else{let r=new ye(s,this),o=r.u(this.options);r.p(t),this.T(o),this._$AH=r}}_$AC(e){let t=Xe.get(e.strings);return t===void 0&&Xe.set(e.strings,t=new K(e)),t}k(e){Ae(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,i,s=0;for(let r of e)s===t.length?t.push(i=new n(this.O(F()),this.O(F()),this,this.options)):i=t[s],i._$AI(r),s++;s<t.length&&(this._$AR(i&&i._$AB.nextSibling,s),t.length=s)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let i=We(e).nextSibling;We(e).remove(),e=i}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},z=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,i,s,r){this.type=1,this._$AH=u,this._$AN=void 0,this.element=e,this.name=t,this._$AM=s,this.options=r,i.length>2||i[0]!==""||i[1]!==""?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=u}_$AI(e,t=this,i,s){let r=this.strings,o=!1;if(r===void 0)e=U(this,e,t,0),o=!G(e)||e!==this._$AH&&e!==E,o&&(this._$AH=e);else{let c=e,a,p;for(e=r[0],a=0;a<r.length-1;a++)p=U(this,c[i+a],t,a),p===E&&(p=this._$AH[a]),o||=!G(p)||p!==this._$AH[a],p===u?e=u:e!==u&&(e+=(p??"")+r[a+1]),this._$AH[a]=p}o&&!s&&this.j(e)}j(e){e===u?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},xe=class extends z{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===u?void 0:e}},we=class extends z{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==u)}},ke=class extends z{constructor(e,t,i,s,r){super(e,t,i,s,r),this.type=5}_$AI(e,t=this){if((e=U(this,e,t,0)??u)===E)return;let i=this._$AH,s=e===u&&i!==u||e.capture!==i.capture||e.once!==i.once||e.passive!==i.passive,r=e!==u&&(i===u||s);s&&this.element.removeEventListener(this.name,this,i),r&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},$e=class{constructor(e,t,i){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(e){U(this,e)}};var ti=Se.litHtmlPolyfillSupport;ti?.(K,Y),(Se.litHtmlVersions??=[]).push("3.3.3");var tt=(n,e,t)=>{let i=t?.renderBefore??e,s=i._$litPart$;if(s===void 0){let r=t?.renderBefore??null;i._$litPart$=s=new Y(e.insertBefore(F(),r),r,void 0,t??{})}return s._$AI(n),s};var Ee=globalThis,b=class extends C{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=tt(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return E}};b._$litElement$=!0,b.finalized=!0,Ee.litElementHydrateSupport?.({LitElement:b});var ii=Ee.litElementPolyfillSupport;ii?.({LitElement:b});(Ee.litElementVersions??=[]).push("4.2.2");var $=n=>(e,t)=>{t!==void 0?t.addInitializer(()=>{customElements.define(n,e)}):customElements.define(n,e)};var ni={attribute:!0,type:String,converter:W,reflect:!1,hasChanged:ie},si=(n=ni,e,t)=>{let{kind:i,metadata:s}=t,r=globalThis.litPropertyMetadata.get(s);if(r===void 0&&globalThis.litPropertyMetadata.set(s,r=new Map),i==="setter"&&((n=Object.create(n)).wrapped=!0),r.set(t.name,n),i==="accessor"){let{name:o}=t;return{set(c){let a=e.get.call(this);e.set.call(this,c),this.requestUpdate(o,a,n,!0,c)},init(c){return c!==void 0&&this.C(o,void 0,n,c),c}}}if(i==="setter"){let{name:o}=t;return function(c){let a=this[o];e.call(this,c),this.requestUpdate(o,a,n,!0,c)}}throw Error("Unsupported decorator location: "+i)};function m(n){return(e,t)=>typeof t=="object"?si(n,e,t):((i,s,r)=>{let o=s.hasOwnProperty(r);return s.constructor.createProperty(r,i),o?Object.getOwnPropertyDescriptor(s,r):void 0})(n,e,t)}function g(n){return m({...n,state:!0,attribute:!1})}var it={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},oe=n=>(...e)=>({_$litDirective$:n,values:e}),re=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,i){this._$Ct=e,this._$AM=t,this._$Ci=i}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}};var D=class extends re{constructor(e){if(super(e),this.it=u,e.type!==it.CHILD)throw Error(this.constructor.directiveName+"() can only be used in child bindings")}render(e){if(e===u||e==null)return this._t=void 0,this.it=e;if(e===E)return e;if(typeof e!="string")throw Error(this.constructor.directiveName+"() called with a non-string value");if(e===this.it)return this._t;this.it=e;let t=[e];return t.raw=t,this._t={_$litType$:this.constructor.resultType,strings:t,values:[]}}};D.directiveName="unsafeHTML",D.resultType=1;var jn=oe(D);var X=class extends D{};X.directiveName="unsafeSVG",X.resultType=2;var nt=oe(X);var ri={"key-round":'<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',lock:'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',"lock-open":'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',phone:'<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',"phone-off":'<path d="M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272"/><path d="M22 2 2 22"/><path d="M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473"/>',mic:'<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',"mic-off":'<path d="M12 19v3"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M16.95 16.95A7 7 0 0 1 5 12v-2"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="m2 2 20 20"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>',"volume-2":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',"volume-x":'<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',timer:'<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',"refresh-cw":'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',"door-open":'<path d="M11 20H2"/><path d="M11 4.562v16.157a1 1 0 0 0 1.242.97L19 20V5.562a2 2 0 0 0-1.515-1.94l-4-1A2 2 0 0 0 11 4.561z"/><path d="M11 4H8a2 2 0 0 0-2 2v14"/><path d="M14 12h.01"/><path d="M22 20h-3"/>',"video-off":'<path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/>',"wifi-off":'<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',"circle-check":'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',"chevron-right":'<path d="m9 18 6-6-6-6"/>',"bell-ring":'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M22 8c0-2.3-.8-4.3-2-6"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/><path d="M4 2C2.8 3.7 2 5.7 2 8"/>',"loader-circle":'<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',"door-closed":'<path d="M10 12h.01"/><path d="M18 20V6a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v14"/><path d="M2 20h20"/>'},V=class extends b{constructor(){super(...arguments);this.name=""}render(){let t=ri[this.name]??"";return l`<svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >${nt(t)}</svg>`}};V.styles=x`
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
  `,d([m()],V.prototype,"name",2),V=d([$("eg-icon")],V);function ae(n){return(n?.locale?.language??n?.language??"").toLowerCase().startsWith("en")?"en":"ru"}var st={status:{ringing:"\u0412\u0445\u043E\u0434\u044F\u0449\u0438\u0439 \u0432\u044B\u0437\u043E\u0432",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435\u2026",active:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",ended:"\u0412\u044B\u0437\u043E\u0432 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D",error:"\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u0430"},compact:{call:"\u0412\u044B\u0437\u043E\u0432",talk:"\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435\u2026",ended:"\u0417\u0430\u0432\u0435\u0440\u0448\u0451\u043D",error:"\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0437\u043E\u0432\u0430"},nameFallback:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D",minimize:"\u0421\u0432\u0435\u0440\u043D\u0443\u0442\u044C",idle:{title:"\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u044B\u0437\u043E\u0432\u0430",sub:"\u0412\u0438\u0434\u0435\u043E \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u043F\u0440\u0438 \u0437\u0432\u043E\u043D\u043A\u0435 \u0432 \u0434\u043E\u043C\u043E\u0444\u043E\u043D"},action:{accept:"\u041F\u0440\u0438\u043D\u044F\u0442\u044C",reject:"\u041E\u0442\u043A\u043B\u043E\u043D\u0438\u0442\u044C",cancel:"\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C",connecting:"\u0421\u043E\u0435\u0434\u0438\u043D\u044F\u0435\u043C\u2026",hangup:"\u0417\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C",retry:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",close:"\u0417\u0430\u043A\u0440\u044B\u0442\u044C",sound:"\u0417\u0432\u0443\u043A",soundOff:"\u0417\u0432\u0443\u043A \u0432\u044B\u043A\u043B.",mic:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",micNoAccess:"\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430",micOn:"\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D",micOff:"\u0412\u044B\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D"},micBanner:{no_https:{title:"\u041C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D",sub:"\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 Home Assistant \u043F\u043E HTTPS, \u0447\u0442\u043E\u0431\u044B \u0433\u043E\u0432\u043E\u0440\u0438\u0442\u044C \u0432 \u0434\u043E\u043C\u043E\u0444\u043E\u043D."},denied:{title:"\u0414\u043E\u0441\u0442\u0443\u043F \u043A \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D\u0443 \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D",sub:"\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u0435 \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u0434\u043B\u044F \u044D\u0442\u043E\u0433\u043E \u0441\u0430\u0439\u0442\u0430 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430.",cta:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C"},prompt:{title:"\u041D\u0443\u0436\u0435\u043D \u0434\u043E\u0441\u0442\u0443\u043F \u043A \u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D\u0443",sub:"\u041D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C\xBB, \u0447\u0442\u043E\u0431\u044B \u0432\u0430\u0441 \u0431\u044B\u043B\u043E \u0441\u043B\u044B\u0448\u043D\u043E.",cta:"\u0420\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u044C"}},stage:{cameraOff:{title:"\u0412\u0438\u0434\u0435\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E",sub:"\u0410\u0443\u0434\u0438\u043E\u0432\u044B\u0437\u043E\u0432 \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u0442\u0441\u044F"},connectionLost:{title:"\u0421\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u0435 \u043F\u0440\u0435\u0440\u0432\u0430\u043D\u043E",sub:"\u041F\u0440\u043E\u0431\u0443\u0435\u043C \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C\u2026"},soundOffChip:"\u0417\u0432\u0443\u043A \u0432\u044B\u043A\u043B.",unmuteAria:"\u0412\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0437\u0432\u0443\u043A",unmuteCta:"\u041D\u0430\u0436\u043C\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u0432\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u0437\u0432\u0443\u043A"},video:{noVideo:"\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u0432\u0438\u0434\u0435\u043E",cameraUnavailable:"\u041A\u0430\u043C\u0435\u0440\u0430 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430",loading:"\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0432\u0438\u0434\u0435\u043E\u2026",playerUnavailable:"\u0412\u0438\u0434\u0435\u043E\u043F\u043B\u0435\u0435\u0440 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u2014 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 HA \u0438\u043B\u0438 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u0435 advanced-camera-card"},open:{labelDefault:"\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C",opened:"\u041E\u0442\u043A\u0440\u044B\u0442\u043E",opening:"\u041E\u0442\u043A\u0440\u044B\u0432\u0430\u044E\u2026",slide:"\u041E\u0442\u043A\u0440\u044B\u0442\u044C",hold:"\u0423\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0439\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C",captionOpened:"\u0414\u0432\u0435\u0440\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u0430",captionError:"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u044C \xB7 \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",captionSlideHint:"\u0421\u0434\u0432\u0438\u043D\u044C\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0432\u0435\u0440\u044C",holdAriaSuffix:"\u2014 \u0443\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0439\u0442\u0435"}},oi={status:{ringing:"Incoming call",connecting:"Connecting\u2026",active:"In call",ended:"Call ended",error:"Call error"},compact:{call:"Call",talk:"In call",connecting:"Connecting\u2026",ended:"Ended",error:"Call error"},nameFallback:"Intercom",minimize:"Minimize",idle:{title:"No active call",sub:"Video appears when someone calls"},action:{accept:"Answer",reject:"Decline",cancel:"Cancel",connecting:"Connecting\u2026",hangup:"Hang up",retry:"Retry",close:"Close",sound:"Sound",soundOff:"Sound off",mic:"Mic",micNoAccess:"No access",micOn:"Turn microphone on",micOff:"Turn microphone off"},micBanner:{no_https:{title:"Microphone unavailable",sub:"Open Home Assistant over HTTPS to talk to the intercom."},denied:{title:"Microphone blocked",sub:"Allow the microphone for this site in your browser settings.",cta:"Retry"},prompt:{title:"Microphone access needed",sub:"Tap \u201CAllow\u201D so you can be heard.",cta:"Allow"}},stage:{cameraOff:{title:"Video unavailable",sub:"Audio call continues"},connectionLost:{title:"Connection lost",sub:"Trying to reconnect\u2026"},soundOffChip:"Sound off",unmuteAria:"Turn sound on",unmuteCta:"Tap to turn on sound"},video:{noVideo:"No active video",cameraUnavailable:"Camera unavailable",loading:"Loading video\u2026",playerUnavailable:"Video player unavailable \u2014 update HA or install advanced-camera-card"},open:{labelDefault:"Open door",opened:"Opened",opening:"Opening\u2026",slide:"Open",hold:"Hold to open",captionOpened:"Door opened",captionError:"Couldn\u2019t open \xB7 Retry",captionSlideHint:"Slide to open the door",holdAriaSuffix:"\u2014 hold"}},ai={ru:st,en:oi};function _(n){return ai[n]??st}var ci={ru:{title:"\u0421\u043E\u0431\u044B\u0442\u0438\u044F",event:{call_accepted:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D: \u043F\u0440\u0438\u043D\u044F\u0442 \u0437\u0432\u043E\u043D\u043E\u043A",call_missed:"\u0414\u043E\u043C\u043E\u0444\u043E\u043D: \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D \u0437\u0432\u043E\u043D\u043E\u043A"},empty:"\u0421\u043E\u0431\u044B\u0442\u0438\u0439 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442",unavailable:"\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0438\u0441\u0442\u043E\u0440\u0438\u044E",retry:"\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",refresh:"\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C",more:"\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0435\u0449\u0451",loading:"\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0438\u0441\u0442\u043E\u0440\u0438\u0438\u2026",devices:"\u0423\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430",allDevices:"\u0412\u0441\u0435 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0430"},en:{title:"Events",event:{call_accepted:"Intercom: answered call",call_missed:"Intercom: missed call"},empty:"No events yet",unavailable:"Unable to load history",retry:"Retry",refresh:"Refresh",more:"Show more",loading:"Loading history\u2026",devices:"Devices",allDevices:"All devices"}};function Re(n){return typeof n=="object"&&n!==null&&!Array.isArray(n)}function li(n){return n==="call_accepted"||n==="call_missed"}function di(n){let e=Re(n)?n:{},t=typeof e.entity_id=="string"?e.entity_id:"",i=typeof e.source_name=="string"?e.source_name:"",r=(Array.isArray(e.events)?e.events:[]).flatMap(o=>{if(!Re(o)||typeof o.event_id!="string"||o.event_id.length===0||!li(o.event_type)||typeof o.occurred_at!="number"||!Number.isFinite(o.occurred_at))return[];let c=typeof o.place_id=="string"?o.place_id:"",a=typeof o.source_id=="string"?o.source_id:"",p=typeof o.source_name=="string"&&o.source_name?o.source_name:i;return[{event_id:o.event_id,event_type:o.event_type,occurred_at:o.occurred_at,feed_id:t,feed_name:i,source_key:c&&a?`${t}:${c}:${a}`:t,source_name:p}]});return{entity_id:t,source_name:i,events:r,page:Number.isInteger(e.page)&&Number(e.page)>=0?Number(e.page):0,last:e.last===!0}}async function rt(n,e,t){let i=await n.callWS({type:"elektronny_gorod/history",entity_id:e,page:t}),s=di(i);if(s.entity_id!==e)throw new Error("History response entity does not match the request");return s}function ce(n,e){let t=new Map;for(let i of[...n,...e])t.set(`${i.feed_id}:${i.event_id}`,i);return[...t.values()].sort((i,s)=>s.occurred_at-i.occurred_at)}function ot(n,e,t){let i=new Set(t);return ce(n.filter(s=>!i.has(s.feed_id)),e)}function Te(n,e=!1){let t=new Map;for(let i of n){let s=i.source_name||i.feed_name,r=e&&i.feed_name&&i.feed_name!==s?`${s} \xB7 ${i.feed_name}`:s;i.source_key&&r&&t.set(i.source_key,{key:i.source_key,label:r})}return[...t.values()].sort((i,s)=>i.label.localeCompare(s.label,"ru"))}function at(n,e){return e?n.filter(t=>t.source_key===e):[...n]}function ct(n,e,t){return n.flatMap(i=>{if(t)return[{entityId:i,page:0}];let s=e.get(i);return s?.last?[]:[{entityId:i,page:s?s.page+1:0}]})}function lt(n,e,t){let i=new Intl.DateTimeFormat("en-CA",{year:"numeric",month:"2-digit",day:"2-digit",timeZone:t}),s=new Intl.DateTimeFormat(e==="en"?"en-US":"ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:t}),r=new Map;for(let o of[...n].sort((c,a)=>a.occurred_at-c.occurred_at)){let c=new Date(o.occurred_at*1e3),a=i.format(c),p=r.get(a)??{key:a,label:s.format(c),events:[]};p.events.push(o),r.set(a,p)}return[...r.values()]}function dt(n,e,t){return new Intl.DateTimeFormat(e==="en"?"en-US":"ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:t}).format(new Date(n*1e3))}function ut(n){if(!Re(n))throw new Error("eg-event-history-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'entity' \u0438\u043B\u0438 'entities'");let e=[...typeof n.entity=="string"&&n.entity?[n.entity]:[],...Array.isArray(n.entities)?n.entities:[]],t=[...new Set(e)];if(!t.length)throw new Error("eg-event-history-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'entity' \u0438\u043B\u0438 'entities'");if(t.some(i=>typeof i!="string"||!i.startsWith("event.")))throw new Error("eg-event-history-card: \u0432\u0441\u0435 'entity' \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C event-\u0441\u0443\u0449\u043D\u043E\u0441\u0442\u044F\u043C\u0438");return{entities:t,...typeof n.title=="string"&&n.title?{title:n.title}:{}}}function le(n){return ci[n]}var M=x`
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
`,ui={idle:"var(--eg-text-2)",ringing:"var(--eg-warning)",connecting:"var(--eg-primary)",active:"var(--eg-success)",ended:"var(--eg-text-2)",error:"var(--eg-error)"};function Pe(n){return ui[n]??"var(--eg-text-2)"}var pt=[M,x`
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
  `];var S=class extends b{constructor(){super(...arguments);this._events=[];this._selectedSource="";this._loading=!1;this._loaded=!1;this._error="";this._loadedEntitiesKey="";this._feedStates=new Map;this._refresh=()=>{this._loading||this._loadPages(!0)};this._more=()=>{!this._loading&&!this._allLast&&this._loadPages(!1)}}setConfig(t){this._config=ut(t)}getCardSize(){return 5}static getStubConfig(){return{entities:["event.account_123456_place_7890_event_history"]}}updated(t){if(!t.has("hass")&&!t.has("_config"))return;let i=this._config?.entities,s=i?.join("\0")??"";!this.hass||!i?.length||s===this._loadedEntitiesKey||(this._loadedEntitiesKey=s,this._events=[],this._selectedSource="",this._feedStates=new Map,this._loaded=!1,this._loadPages(!0))}get _lang(){return ae(this.hass)}get _allLast(){let t=this._config?.entities??[];return t.length>0&&t.every(i=>this._feedStates.get(i)?.last===!0)}async _loadPages(t){let i=this.hass,s=this._config?.entities;if(!i||!s?.length)return;let r=s.join("\0"),o=ct(s,this._feedStates,t);if(o.length){this._loading=!0,this._error="";try{let c=await Promise.allSettled(o.map(({entityId:v,page:w})=>rt(i,v,w)));if(this._loadedEntitiesKey!==r)return;let a=[],p=!1,f=!1,h=[];if(c.forEach((v,w)=>{if(v.status==="rejected"){p=!0;return}f=!0,a=ce(a,v.value.events);let T=o[w]?.entityId;T&&(h.push(T),this._feedStates.set(T,{page:v.value.page,last:v.value.last}))}),f){this._events=t?ot(this._events,a,h):ce(this._events,a);let v=Te(this._events,s.length>1);this._selectedSource&&!v.some(w=>w.key===this._selectedSource)&&(this._selectedSource="")}p&&(this._error=le(this._lang).unavailable),this._loaded=!0}catch{this._loadedEntitiesKey===r&&(this._error=le(this._lang).unavailable)}finally{this._loadedEntitiesKey===r&&(this._loading=!1,this._loaded=!0)}}}render(){let t=le(this._lang),i=Te(this._events,(this._config?.entities.length??0)>1),s=at(this._events,this._selectedSource),r=lt(s,this._lang);return l`
      <ha-card>
        <header>
          <h2>${this._config?.title??t.title}</h2>
          <button
            class="refresh"
            aria-label=${t.refresh}
            title=${t.refresh}
            ?disabled=${this._loading}
            @click=${this._refresh}
          ><eg-icon class=${this._loading?"spin":""} name="refresh-cw"></eg-icon></button>
        </header>
        <div class="content" aria-live="polite">
          ${i.length>1?this._renderFilters(i,t):u}
          ${this._renderBody(r,t,i)}
          ${this._loaded&&this._error?l`<p class="inline-error" role="alert">${this._error}</p>`:u}
          ${this._loaded&&!this._allLast?l`<footer><button class="more" ?disabled=${this._loading} @click=${this._more}>
                ${this._loading?t.loading:t.more}
              </button></footer>`:u}
        </div>
      </ha-card>
    `}_renderBody(t,i,s){return!this._loaded&&this._loading?l`<div class="state" role="status" aria-label=${i.loading}>
        <div class="skeleton"><div class="skeleton-line"></div><div class="skeleton-line"></div></div>
      </div>`:!this._events.length&&this._error?l`<div class="state error" role="alert">
        <span>${this._error}</span>
        <button class="retry" @click=${this._refresh}>${i.retry}</button>
      </div>`:t.length?l`${t.map(r=>l`
      <section aria-labelledby="day-${r.key}">
        <h3 id="day-${r.key}">${r.label}</h3>
        <ul class="events">
          ${r.events.map(o=>this._renderEvent(o,i,s))}
        </ul>
      </section>
    `)}`:l`<div class="state">${i.empty}</div>`}_renderEvent(t,i,s){let r=t.event_type==="call_missed",o=new Date(t.occurred_at*1e3),c=s.find(a=>a.key===t.source_key)?.label??t.source_name;return l`<li class="event ${r?"missed":"accepted"}">
      <span class="event-icon"><eg-icon name=${r?"phone-off":"phone"}></eg-icon></span>
      <span class="event-copy">
        <span class="event-title">${i.event[t.event_type]}</span>
        ${c?l`<span class="source">${c}</span>`:u}
      </span>
      <time datetime=${o.toISOString()}>${dt(t.occurred_at,this._lang)}</time>
    </li>`}_renderFilters(t,i){return l`<div class="filters" aria-label=${i.devices}>
      <button
        class="chip ${this._selectedSource?"":"active"}"
        aria-pressed=${this._selectedSource?"false":"true"}
        @click=${()=>{this._selectedSource=""}}
      >${i.allDevices}</button>
      ${t.map(s=>l`<button
        class="chip ${this._selectedSource===s.key?"active":""}"
        aria-pressed=${this._selectedSource===s.key?"true":"false"}
        @click=${()=>{this._selectedSource=s.key}}
      >${s.label}</button>`)}
    </div>`}};S.styles=pt,d([m({attribute:!1})],S.prototype,"hass",2),d([g()],S.prototype,"_config",2),d([g()],S.prototype,"_events",2),d([g()],S.prototype,"_selectedSource",2),d([g()],S.prototype,"_loading",2),d([g()],S.prototype,"_loaded",2),d([g()],S.prototype,"_error",2),S=d([$("eg-event-history-card")],S);var pi=new Set(["idle","ringing","connecting","active","ended","error"]);function ht(n){return n&&pi.has(n)?n:"idle"}var I={visible:!1,video:"none",actions:[],showOpen:!1,showTimer:!1,showAnswerWindow:!1,busy:!1,isError:!1};function gt(n){switch(n){case"ringing":return{...I,visible:!0,video:"doorbell",actions:["reject","accept"],showOpen:!0,showAnswerWindow:!0};case"connecting":return{...I,visible:!0,video:"doorbell",actions:["cancel","connecting"],showOpen:!0,busy:!0};case"active":return{...I,visible:!0,video:"call",actions:["mic","sound","hangup"],showOpen:!0,showTimer:!0};case"error":return{...I,visible:!0,video:"none",actions:["retry","hangup"],showOpen:!0,isError:!0};case"ended":return{...I,visible:!0,video:"call",actions:["close"],showOpen:!0};default:return{...I}}}function ft(n,e){if(n==="call")return e.camera;if(n==="doorbell")return e.doorbell_camera??e.camera}function hi(n){try{let e=n.getVideoPlaybackQuality?.();return typeof e?.totalVideoFrames=="number"?e.totalVideoFrames:void 0}catch{return}}var gi=2,fi=1e3;function mi(n){let e=n&&typeof n=="object"&&"name"in n?n.name:void 0;return typeof e=="string"&&/^[A-Za-z]{1,40}$/.test(e)?e:"Error"}function mt(n){if(n.querySelector("img"))return!0;for(let e of n.querySelectorAll("*"))if(e.shadowRoot&&mt(e.shadowRoot))return!0;return!1}function de(n){let e=[...n.querySelectorAll("video")];for(let t of n.querySelectorAll("*"))t.shadowRoot&&e.push(...de(t.shadowRoot));return e}var Me=class{constructor(e=()=>{}){this._onEvent=e;this._last=new WeakMap}tick(e){let t=!1;for(let i of e){if(i.paused&&i.readyState>=gi){i.muted=!0,this._onEvent("play_nudge");let c=a=>this._onEvent(`play_err_${mi(a)}`);try{let a=i.play();a&&typeof a.catch=="function"&&a.catch(c)}catch(a){c(a)}}let s=this._last.get(i),r=hi(i);if(this._last.set(i,{t:i.currentTime,f:r}),i.paused||s===void 0)continue;(r!==void 0&&s.f!==void 0&&(r>0||s.f>0)?r>s.f:i.currentTime>s.t)&&(t=!0)}return t}reset(){this._last=new WeakMap}},R=class extends b{constructor(){super(...arguments);this.uiLang="ru";this._provider="pending";this._watch=new Me(t=>this.dispatchEvent(new CustomEvent("video-diag",{detail:{name:t},bubbles:!0,composed:!0})));this._live=!1;this._measurable=!0}connectedCallback(){super.connectedCallback(),this._resolveProvider(),this._watchTimer=window.setInterval(()=>this._checkVideo(),fi)}disconnectedCallback(){super.disconnectedCallback(),this._watchTimer&&clearInterval(this._watchTimer),this._watchTimer=void 0,this._setLive(!1,!0)}_checkVideo(){let t=this._provider==="ha"||this._provider==="webrtc",i=de(this.renderRoot),s=i.length>0||!mt(this.renderRoot);this._setLive(t&&this._watch.tick(i),s)}_setLive(t,i){t===this._live&&i===this._measurable||(this._live=t,this._measurable=i,this.dispatchEvent(new CustomEvent("video-live",{detail:{live:t,measurable:i},bubbles:!0,composed:!0})))}async _resolveProvider(){if(customElements.get("ha-camera-stream")){this._provider="ha";return}try{await window.loadCardHelpers?.()}catch{}customElements.get("ha-camera-stream")?this._provider="ha":customElements.get("webrtc-camera")?this._provider="webrtc":this._provider="none"}updated(t){t.has("entity")&&(this._watch.reset(),this._setLive(!1,!0)),this._provider==="webrtc"&&this._syncWebrtc(t)}_syncWebrtc(t){let i=this.renderRoot.querySelector("#webrtc-host");if(!(!i||!this.entity||!this.hass))if(t.has("entity")||t.has("_provider")||!this._webrtcEl){i.replaceChildren();let s=document.createElement("webrtc-camera");s.setConfig({entity:this.entity,muted:!0}),s.hass=this.hass,i.appendChild(s),this._webrtcEl=s}else this._webrtcEl.hass=this.hass}render(){let t=_(this.uiLang).video;if(!this.entity||!this.hass)return this._frame("video-off",t.noVideo);let i=this.hass.states[this.entity];if(!i)return this._frame("video-off",t.cameraUnavailable);switch(this._provider){case"pending":return this._frame("video-off",t.loading);case"ha":return l`
          <ha-camera-stream
            .hass=${this.hass}
            .stateObj=${i}
            .muted=${!0}
          ></ha-camera-stream>
        `;case"webrtc":return l`<div id="webrtc-host"></div>`;default:return this._frame("video-off",t.playerUnavailable)}}_frame(t,i){return l`
      <div class="frame" role="img" aria-label=${i}>
        <eg-icon name=${t}></eg-icon>
        <span>${i}</span>
      </div>
      ${u}
    `}};R.styles=x`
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
  `,d([m({attribute:!1})],R.prototype,"hass",2),d([m()],R.prototype,"entity",2),d([m()],R.prototype,"uiLang",2),d([g()],R.prototype,"_provider",2),R=d([$("eg-call-video")],R);var _i=2;function vi(n){let e=n?.attributes?.supported_features;return typeof e=="number"&&(e&_i)!==0}function bi(n){return n?.attributes?.video_unavailable===!0}function _t(n){return n.ended?"ended":n.isError?"connection_lost":!n.cam||n.cam.state==="unavailable"?"camera_off":n.callCamera&&!vi(n.cam)?n.answered&&!bi(n.cam)?"video_pending":"camera_off":"live"}function Le(n){switch(n){case"video_pending":return"placeholder-pending";case"camera_off":return"placeholder-camera";case"connection_lost":return"placeholder-connection";case"ended":return"dimmed";default:return"video"}}function vt(n){return Le(n)==="video"}var k=class extends b{constructor(){super(...arguments);this.live=!1;this.soundOff=!1;this.stageState="live";this.audioBlocked=!1;this.uiLang="ru";this._videoLive=!1;this._videoMeasurable=!0;this._unmute=()=>{this.dispatchEvent(new CustomEvent("unmute",{bubbles:!0,composed:!0}))};this._onVideoLive=t=>{this._videoLive=t.detail.live,this._videoMeasurable=t.detail.measurable!==!1}}willUpdate(t){(t.has("entity")||Le(this.stageState)!=="video")&&(this._videoLive=!1,this._videoMeasurable=!0)}render(){let t=_(this.uiLang),i=Le(this.stageState);return i==="placeholder-pending"?l`${this._placeholder("loader-circle","muted",_(this.uiLang).video.loading,"")}${this._audioCta()}`:i==="placeholder-camera"?l`${this._placeholder("video-off","muted",t.stage.cameraOff.title,t.stage.cameraOff.sub)}${this._audioCta()}`:i==="placeholder-connection"?l`${this._placeholder("wifi-off","err",t.stage.connectionLost.title,t.stage.connectionLost.sub)}${this._audioCta()}`:l`
      ${i==="video"?l`<eg-call-video
            .hass=${this.hass}
            .uiLang=${this.uiLang}
            .entity=${this.entity}
            @video-live=${this._onVideoLive}
          ></eg-call-video>`:l`<div class="dim" aria-hidden="true"></div>`}
      <div class="top">
        ${this.live&&this._videoLive?l`<span class="live"><span class="live-dot" aria-hidden="true"></span>LIVE</span>`:this.live&&this._videoMeasurable?l`<span class="chip pending"><eg-icon class="spin" name="loader-circle"></eg-icon>${t.video.loading}</span>`:u}
        ${this.soundOff?l`<span class="chip"><eg-icon name="volume-x"></eg-icon>${t.stage.soundOffChip}</span>`:u}
      </div>
      ${this._audioCta()}
    `}_audioCta(){if(!this.audioBlocked)return u;let t=_(this.uiLang);return l`
      <button class="tap" @click=${this._unmute} aria-label=${t.stage.unmuteAria}></button>
      <span class="cta" aria-hidden="true">
        <eg-icon name="volume-x"></eg-icon>${t.stage.unmuteCta}
      </span>
    `}_placeholder(t,i,s,r){return l`
      <div class="fallback ${i}" role="img" aria-label=${s}>
        <eg-icon name=${t}></eg-icon>
        <span class="fb-title">${s}</span>
        ${r?l`<span class="fb-sub">${r}</span>`:u}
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
    `],d([m({attribute:!1})],k.prototype,"hass",2),d([m()],k.prototype,"entity",2),d([m({type:Boolean})],k.prototype,"live",2),d([m({type:Boolean})],k.prototype,"soundOff",2),d([m()],k.prototype,"stageState",2),d([m({type:Boolean})],k.prototype,"audioBlocked",2),d([m()],k.prototype,"uiLang",2),d([g()],k.prototype,"_videoLive",2),d([g()],k.prototype,"_videoMeasurable",2),k=d([$("eg-call-stage")],k);function yt(n){return n<0?0:n>1?1:n}function yi(n,e,t,i){let s=Math.max(1,t-i);return yt((n-e-i/2)/s)}function xi(n,e){return yt(n/Math.max(1,e))}var wi=.92,ki=800,bt=68,A=class extends b{constructor(){super(...arguments);this.mode="hold";this.disabled=!1;this.label="";this.uiLang="ru";this.status="idle";this._progress=0;this._arming=!1;this._raf=0;this._holdStart=0;this._trackRect=null;this._knobW=bt;this._holdTick=()=>{if(this._progress=xi(performance.now()-this._holdStart,ki),this._progress>=1){this._commit();return}this._raf=requestAnimationFrame(this._holdTick)};this._onHoldDown=t=>{this.disabled||(t.target.setPointerCapture?.(t.pointerId),this._arming=!0,this._holdStart=performance.now(),this._raf=requestAnimationFrame(this._holdTick))};this._onHoldUp=()=>{this._progress<1&&this._reset()};this._onSlideDown=t=>{if(this.disabled)return;let i=t.currentTarget.closest(".track");this._trackRect=i?.getBoundingClientRect()??null;let s=i?.querySelector(".knob");this._knobW=s?.getBoundingClientRect().width||bt,t.target.setPointerCapture?.(t.pointerId),this._arming=!0};this._onSlideMove=t=>{!this._arming||!this._trackRect||(this._progress=yi(t.clientX,this._trackRect.left,this._trackRect.width,this._knobW))};this._onSlideUp=()=>{this._progress>=wi?this._commit():this._reset()};this._onTap=()=>{this.disabled||this._fireOpen()}}get _ariaLabel(){return this.label||_(this.uiLang).open.labelDefault}disconnectedCallback(){super.disconnectedCallback(),this._reset()}updated(t){t.has("status")&&(this.status==="idle"||this.status==="error")&&(this._progress=0)}_fireOpen(){this.dispatchEvent(new CustomEvent("open",{bubbles:!0,composed:!0}))}_reset(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=0,this._trackRect=null}_commit(){this._raf&&cancelAnimationFrame(this._raf),this._raf=0,this._arming=!1,this._progress=1,this._trackRect=null,this._fireOpen()}render(){let t=this.mode==="tap"?this._renderTap():this.mode==="slide"?this._renderSlide():this._renderHold();return l`
      <div class="wrap" style="--eg-prog:${this._vp()}">
        ${t}
        ${this._caption()}
      </div>
    `}_caption(){let t=_(this.uiLang).open,i="",s="";return this.status==="opened"?(i=t.captionOpened,s="st-opened"):this.status==="error"?(i=t.captionError,s="st-error"):this.status==="opening"?i="":this.mode==="slide"&&(i=t.captionSlideHint),l`<span class="caption ${s}">${i||l`&nbsp;`}</span>`}_labelText(){let t=_(this.uiLang).open;return this.status==="opened"?t.opened:this.status==="opening"?t.opening:this.mode==="slide"?t.slide:t.hold}_barIcon(){return this.status==="opening"?"loader-circle":this.status==="opened"?"lock-open":"key-round"}_knobIcon(){return this.status==="opening"?"loader-circle":"key-round"}_vp(){return this.status==="opening"||this.status==="opened"?1:this._progress}_statusClass(){return this.status==="opened"?"st-opened":this.status==="opening"?"st-opening":this.status==="error"?"st-error":""}_renderTap(){return l`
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
    `],d([m()],A.prototype,"mode",2),d([m({type:Boolean})],A.prototype,"disabled",2),d([m()],A.prototype,"label",2),d([m()],A.prototype,"uiLang",2),d([m()],A.prototype,"status",2),d([g()],A.prototype,"_progress",2),d([g()],A.prototype,"_arming",2),A=d([$("eg-open-control")],A);function N(n){if(n===3)return!0;let e=n&&typeof n=="object"&&"error"in n?n.error:void 0;return!!e&&typeof e=="object"&&e.code===3}function J(n){if(n instanceof Error)return n.message;if(typeof n=="string")return n;if(typeof n=="number")return N(n)?"Connection lost":`\u043E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0435\u0434\u0438\u043D\u0435\u043D\u0438\u044F ${n}`;if(n&&typeof n=="object"){let e=n;if(typeof e.message=="string")return e.message;if(e.error&&typeof e.error.message=="string")return e.error.message}return"\u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430\u044F \u043E\u0448\u0438\u0431\u043A\u0430"}function xt(n){if(N(n))return"connection_lost";let e=n&&typeof n=="object"&&"code"in n?n.code:void 0;return typeof e=="string"&&/^[a-z0-9_]{1,40}$/i.test(e)?e:"error"}var wt={type:"elektronny_gorod/intercom_uplink"},kt={type:"elektronny_gorod/intercom_downlink"};function He(n,e){let t=Object.keys(n);return t.length===Object.keys(e).length&&t.every(i=>i in e&&Object.is(n[i],e[i]))}function $t(n,e,t=!1){return!e||n==="denied"?!1:n==="granted"||t}function St(n,e,t){return n?e==="denied"?"denied":e==="prompt"&&!t?"prompt":"none":"no_https"}function ue(n){try{n.node&&(n.node.port.onmessage=null,n.node.disconnect()),n.src?.disconnect()}catch{}try{n.stream?.getTracks().forEach(e=>e.stop())}catch{}try{n.ac?.close().catch(()=>{})}catch{}n.node=void 0,n.src=void 0,n.stream=void 0,n.ac=void 0}var Q=class Q{constructor(e,t=()=>{},i=wt){this._getConn=e;this._onChange=t;this._command=i;this.active=!1;this.lastError="";this._sent=0;this._captureAnnounced=!1}setCommand(e){this._command=e,this._sub&&!He(this._sub.command,e)&&(this._sub=void 0)}hasGrantedBefore(){try{return typeof localStorage<"u"&&localStorage.getItem(Q._GRANT_KEY)==="1"}catch{return!1}}markGranted(){try{typeof localStorage<"u"&&localStorage.setItem(Q._GRANT_KEY,"1")}catch{}}async queryPermission(){try{return(await navigator.permissions?.query({name:"microphone"}))?.state??"unknown"}catch{return"unknown"}}get secure(){return typeof window<"u"&&window.isSecureContext===!0}stats(){let e=this._getConn();return{active:this.active,engaged:this.engaged,handler:this._sub!==void 0,sub:e!==void 0&&this._sub!==void 0&&this._sub.socket===e.socket,sent:this._sent}}get engaged(){return this.active||this._starting!==void 0}start(){if(this.active)return Promise.resolve();if(this._starting)return this._starting;let e={};this._run=e,this._sent=0,this._emit("ul_start");let t=this._start(e).finally(()=>{this._starting===t&&(this._starting=void 0,this._onChange())});return this._starting=t,this._onChange(),t}async _start(e){let t=this._getConn();if(!t){this._fail("\u043D\u0435\u0442 \u0441\u0432\u044F\u0437\u0438 \u0441 Home Assistant");return}if(!navigator.mediaDevices?.getUserMedia){this._fail("\u043C\u0438\u043A\u0440\u043E\u0444\u043E\u043D \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D (\u043D\u0443\u0436\u0435\u043D HTTPS-origin)");return}let i={};this._startRes=i;let s=()=>this._run===e?!1:(ue(i),!0);try{let r=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:!0,noiseSuppression:!0,autoGainControl:!0}});if(i.stream=r,s())return;this._capture(!0);let o=window.AudioContext||window.webkitAudioContext,c=new o;i.ac=c;let a=c.sampleRate;if(await this._subscribing?.catch(()=>{}),s())return;if(!this._validSub(t,a))try{await this._subscribe(t,a)}catch(h){if(!N(h))throw h;this._emit("ul_lost")}if(s()||(await c.audioWorklet.addModule(this._workletUrl()),s()))return;let p=new AudioWorkletNode(c,"eg-pcm-int16",{numberOfOutputs:0});i.node=p,p.port.onmessage=h=>{this._sendFrame(h.data,a,p)};let f=c.createMediaStreamSource(r);i.src=f,f.connect(p),this._startRes===i&&(this._startRes=void 0),this._ctx={ac:c,stream:r,node:p,src:f},this._emit("ul_on"),this.active=!0,this.lastError="",this.markGranted(),this._onChange()}catch(r){if(s())return;this._capture(!1),ue(i),this._fail(J(r))}}stop(){this.engaged&&this._emit("ul_stop"),this._capture(!1),this._run=void 0,this._starting=void 0,this._startRes&&ue(this._startRes),this._startRes=void 0;let e=this._ctx;if(this._ctx=void 0,e&&ue(e),this.active=!1,this._wUrl){try{URL.revokeObjectURL(this._wUrl)}catch{}this._wUrl=void 0}this._onChange()}_validSub(e,t){let i=this._sub;if(!(!i||!e.socket||i.socket!==e.socket||i.sampleRate!==t||!He(i.command,this._command)))return i}_subscribe(e,t){let i=this._command,s=(async()=>{try{let o={handlerId:(await e.sendMessagePromise({...i,sample_rate:t})).handler_id,sampleRate:t,socket:e.socket,command:i};return this._sub=o,this._emit("ul_sub"),o}finally{this._subscribing=void 0}})();return this._subscribing=s,s}_sendFrame(e,t,i){let s=this._getConn(),r=s?.socket;if(!s||!r||r.readyState!==1)return;let o=this._validSub(s,t);if(!o){this._subscribing||(this._emit("ul_resub"),this._subscribe(s,t).catch(a=>{N(a)?this._emit("ul_lost"):this._ctx?.node===i&&this._fail(J(a))}));return}let c=new Uint8Array(1+e.byteLength);c[0]=o.handlerId,c.set(new Uint8Array(e.buffer),1),r.send(c),this._sent++}_emit(e){try{this.onEvent?.(e)}catch{}}_capture(e){if(this._captureAnnounced!==e){this._captureAnnounced=e;try{this.onCapture?.(e)}catch{}}}_fail(e){this._emit("ul_err"),this.lastError=e,this.stop()}_workletUrl(){if(this._wUrl)return this._wUrl;let e=`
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
      registerProcessor("eg-pcm-int16", EgPcmInt16);`;return this._wUrl=URL.createObjectURL(new Blob([e],{type:"application/javascript"})),this._wUrl}};Q._GRANT_KEY="eg-intercom-mic-granted";var pe=Q;var $i=8e3;function Si(n){let e=~n&255,t=e>>4&7,s=(((e&15)<<3)+132<<t)-132;return e&128?0-s:s}var Ai=(()=>{let n=new Float32Array(256);for(let e=0;e<256;e++)n[e]=Si(e)/32768;return n})();function Ci(n){let e=new Float32Array(n.length);for(let t=0;t<n.length;t++)e[t]=Ai[n[t]];return e}function Ei(n){let e=atob(n),t=new Uint8Array(e.length);for(let i=0;i<e.length;i++)t[i]=e.charCodeAt(i);return t}function Ri(n,e,t){if(e===t||n.length===0)return n;let i=Math.max(1,Math.round(n.length*t/e)),s=new Float32Array(i),r=e/t;for(let o=0;o<i;o++){let c=o*r,a=Math.floor(c),p=c-a,f=n[Math.min(a,n.length-1)],h=n[Math.min(a+1,n.length-1)];s[o]=f+(h-f)*p}return s}var Ti={target:.08,max:.25,min:.01},Oe=class{constructor(e=Ti){this._opts=e;this._next=0}schedule(e,t){let i=this._next-e;if(i<this._opts.min)this._next=e+this._opts.target;else if(i>this._opts.max)return null;let s=this._next;return this._next+=t,s}reset(){this._next=0}rebase(e,t){this._next=t+Math.max(0,this._next-e)}floor(e){e>this._next&&(this._next=e)}lead(e){return Math.max(0,this._next-e)}},Pi=160,At="playback";function Ct(n){return typeof n=="number"&&Number.isFinite(n)?Math.round(n*1e3):void 0}function Mi(){try{let e=(typeof navigator>"u"?void 0:navigator)?.audioSession?.type;return typeof e=="string"?e:void 0}catch{return}}var he=class{constructor(e,t=()=>{},i=kt){this._getConn=e;this._onChange=t;this._command=i;this.active=!1;this.lastError="";this._rx=0;this._played=0;this._dropped=0;this._muted=!1;this._route="media";this._captureOpen=!1;this._sched=new Oe;this._nativeRate=!0;this._onReady=()=>{let e=this._run,t=this._getConn();if(!e||!this.active||!t?.socket||this._sub?.socket===t.socket||this._resubscribing)return;this._sub=void 0,this._sched.reset(),this._emit("dl_resub");let i=this._subscribe(t,e).then(()=>this._emit("dl_sub")).catch(s=>{this._lostOrFail(e,s)}).finally(()=>{this._resubscribing===i&&(this._resubscribing=void 0)});this._resubscribing=i}}setCommand(e){this._command=e}get engaged(){return this.active||this._starting!==void 0}get blocked(){return this.engaged&&this._output()?.ac.state!=="running"}get route(){return this._route}get muted(){return this._muted}stats(){let e=this._output(),t=e?.ac,i=(this._last??e)?.ac;return{sub:this._sub!==void 0,active:this.active,muted:this._muted,ctx:t?.state??"none",buf_ms:i?Math.round(this._sched.lead(i.currentTime)*1e3):0,rx:this._rx,played:this._played,dropped:this._dropped,route:this._route,ctx_src:e?.src??"none",after_capture:e?.afterCapture??!1,latency_hint:e?.hint,ctx_rate:t?.sampleRate,base_ms:Ct(t?.baseLatency),out_ms:Ct(t?.outputLatency),as_type:Mi()}}setMuted(e){this._muted=e;for(let t of[this._own,this._call])t&&(t.gain.gain.value=e?0:1)}setRoute(e){this._route=e,this._syncCall()}setCapture(e){this._captureOpen!==e&&(this._captureOpen=e,this._syncCall(),this._onChange())}prime(){let e=this._ensureContext();e&&e.state!=="running"&&e.resume().then(this._onChange,()=>{this._emit("ctx_resume_err"),this._onChange()})}start(){if(this.active)return Promise.resolve();if(this._starting)return this._starting;let e={};this._run=e;let t=this._start(e).finally(()=>{this._starting===t&&(this._starting=void 0),this._syncCall(),this._onChange()});return this._starting=t,this._syncCall(),t}stop(){this._run=void 0,this._starting=void 0,this._resubscribing=void 0,this.active=!1,this._dropSub(),this._detachReady(),this._silence(),this._syncCall();let e=this._own?.ac;e&&e.state==="running"&&e.suspend().catch(()=>{}),this._onChange()}dispose(){this.stop();let e=this._own?.ac;this._own=void 0,e&&(e.removeEventListener("statechange",this._onChange),e.close().catch(()=>{}))}async _start(e){this._rx=0,this._played=0,this._dropped=0;let t=this._getConn();if(!t){this._fail(e,"\u043D\u0435\u0442 \u0441\u0432\u044F\u0437\u0438 \u0441 Home Assistant");return}this.prime(),this._attachReady(t);let i=!1;try{await this._subscribe(t,e)}catch(s){if(!this._lostOrFail(e,s))return;i=!0}this._run===e&&(i||this._emit("dl_sub"),this.active=!0,this.lastError="",i&&t.socket&&this._onReady())}_lostOrFail(e,t){return this._emit(`dl_err_${xt(t)}`),N(t)?!0:(this._fail(e,J(t)),!1)}async _subscribe(e,t){let i=await e.subscribeMessage(r=>this._onEvent(r,t),this._command,{resubscribe:!1}),s=e.socket;if(this._run!==t||!s){i().catch(()=>{});return}this._sub={unsub:i,socket:s}}_onEvent(e,t){if(this._run===t){if("ended"in e){this._emit("dl_ended"),this.stop();return}e.codec!=="PCMU"||typeof e.data!="string"||this._play(Ci(Ei(e.data)),e.sample_rate??$i)}}_play(e,t){let i=this._output(),s=Math.round(e.length/Pi);if(this._rx+=s,!i||i.ac.state!=="running"||e.length===0){this._dropped+=s;return}i!==this._last&&this._moveTo(i);let r=i.ac,o=e.length/t,c=this._sched.schedule(r.currentTime,o);if(c===null){this._dropped+=s;return}this._played+=s,i.end=Math.max(i.end,c+o);let a=r.createBufferSource();a.buffer=this._buffer(r,e,t),a.connect(i.gain),a.onended=()=>{i.sources.delete(a),a.disconnect()},i.sources.add(a),a.start(c)}_output(){return this._call&&this._call.ac.state==="running"?this._call:this._own}_syncCall(){let e=this._route==="call"&&this._captureOpen&&this.engaged;e&&!this._call?this._openCall():!e&&this._call&&this._closeCall()}_openCall(){let e=window.AudioContext||window.webkitAudioContext;if(!e)return;let t=new e({latencyHint:At});t.addEventListener("statechange",()=>this._emit(`call_ctx_${t.state}`)),this._call=this._makeOutput(t,"call",At,!0)}_closeCall(){let e=this._call;e&&(this._call=void 0,this._silenceOutput(e),e.ac.close().catch(()=>{}),this._last===e&&(this._last=void 0,this._sched.reset(),this._emit("dl_out_own")))}_moveTo(e){let t=this._last;this._last=e,t&&(t.ac.state==="running"?this._sched.rebase(t.ac.currentTime,e.ac.currentTime):this._sched.reset(),this._emit(`dl_out_${e.src}`)),this._sched.floor(e.end)}_makeOutput(e,t,i,s){let r=e.createGain();return r.gain.value=this._muted?0:1,r.connect(e.destination),{ac:e,gain:r,src:t,hint:i,afterCapture:s,sources:new Set,end:0}}_buffer(e,t,i){if(this._nativeRate)try{let o=e.createBuffer(1,t.length,i);return o.getChannelData(0).set(t),o}catch{this._nativeRate=!1}let s=Ri(t,i,e.sampleRate),r=e.createBuffer(1,s.length,e.sampleRate);return r.getChannelData(0).set(s),r}_ensureContext(){if(this._own)return this._own.ac;let e=window.AudioContext||window.webkitAudioContext;if(!e)return;let t=new e;return this._own=this._makeOutput(t,"own","interactive",this._captureOpen),t.addEventListener("statechange",this._onChange),t.addEventListener("statechange",()=>this._emit(`ctx_${t.state}`)),t}_attachReady(e){this._readyConn!==e&&(this._detachReady(),e.addEventListener?.("ready",this._onReady),this._readyConn=e)}_detachReady(){this._readyConn?.removeEventListener?.("ready",this._onReady),this._readyConn=void 0}_dropSub(){let e=this._sub;this._sub=void 0,e&&this._getConn()?.socket===e.socket&&e.unsub().catch(()=>{})}_silence(){for(let e of[this._own,this._call])e&&this._silenceOutput(e);this._last=void 0,this._sched.reset()}_silenceOutput(e){for(let t of e.sources)try{t.onended=null,t.stop(),t.disconnect()}catch{}e.sources.clear(),e.end=0}_emit(e){try{this.onEvent?.(e)}catch{}}_fail(e,t){this._run===e&&(this.lastError=t,this.stop())}};var Tt="custom_components.elektronny_gorod.card",Li="eg-card diag ",Hi={intervalMs:2e3,minGapMs:500},Oi=20;function Pt(n){let e=/Android/i.test(n)?"android":/iPhone|iPad|iPod/i.test(n)?"ios":/Macintosh|Mac OS X/i.test(n)?"mac":/Windows/i.test(n)?"windows":/Linux|X11/i.test(n)?"linux":"other",t=/Edg\//.test(n)?`edge${ge(n,/Edg\/(\d+)/)}`:/Firefox\//.test(n)?`firefox${ge(n,/Firefox\/(\d+)/)}`:/Chrome\//.test(n)?`chrome${ge(n,/Chrome\/(\d+)/)}`:/Safari\//.test(n)||/AppleWebKit/.test(n)?`safari${ge(n,/Version\/(\d+)/)}`:"other",i=[e,t];return(/; wv\)/.test(n)||/iPhone|iPad/.test(n)&&!/Safari\//.test(n))&&i.push("webview"),/Home ?Assistant/i.test(n)&&i.push("ha-app"),i.join("/")}function ge(n,e){return e.exec(n)?.[1]??""}function Mt(n){let e=new Map,t=[];for(let o of n)t.push(o),typeof o.id=="string"&&e.set(o.id,o);let i=t.find(o=>o.type==="transport"&&typeof o.selectedCandidatePairId=="string"),s=(i&&e.get(i.selectedCandidatePairId))??t.find(o=>o.type==="candidate-pair"&&(o.selected===!0||o.nominated===!0&&o.state==="succeeded")),r={};if(s){let o=e.get(s.localCandidateId),c=e.get(s.remoteCandidateId);r.pair={state:s.state,local:Et(o),remote:Et(c),rtt_ms:typeof s.currentRoundTripTime=="number"?Math.round(s.currentRoundTripTime*1e3):void 0}}for(let o of t){if(o.type!=="inbound-rtp")continue;let c=o.kind??o.mediaType;c==="video"?r.in_video=Rt(o,["bytesReceived","packetsReceived","packetsLost","framesReceived","framesDecoded","framesDropped","keyFramesDecoded","pliCount","nackCount","freezeCount"]):c==="audio"&&(r.in_audio=Rt(o,["bytesReceived","packetsReceived","packetsLost"]))}return r}function Et(n){if(!n)return;let e=typeof n.candidateType=="string"?n.candidateType:"?",t=typeof n.protocol=="string"?n.protocol:"?",i=typeof n.relayProtocol=="string"?`/${n.relayProtocol}`:"";return`${e}/${t}${i}`}function Rt(n,e){let t={};for(let i of e)typeof n[i]=="number"&&(t[i]=n[i]);return t}var Di=/(^|_)(address|ip|port|url|token|candidate|place|account|call_?id|entity)/i,Ni=/\b(?:\d{1,3}\.){3}\d{1,3}\b/,Ui=/\b[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}\b/i;function De(n){if(Array.isArray(n))return n.map(De);if(n&&typeof n=="object"){let e={};for(let[t,i]of Object.entries(n))Di.test(t)||i===void 0||(e[t]=De(i));return e}return typeof n=="string"&&(Ni.test(n)||Ui.test(n)||/:\/\//.test(n))?"[scrubbed]":n}function Lt(n,e){let t=[...n.querySelectorAll(e)];for(let i of n.querySelectorAll("*"))i.shadowRoot&&t.push(...Lt(i.shadowRoot,e));return t}var Ht=[["ha-web-rtc-player","webrtc"],["ha-hls-player","hls"],["webrtc-camera","webrtc-camera"]];function Ot(n){return Ht.filter(([e])=>Lt(n,e).length>0).map(([,e])=>e)}function Ue(n){let t=n.getRootNode().host?.localName??"?";return Ht.find(([i])=>i===t)?.[1]??t}function Dt(n){let e=typeof n.getVideoPlaybackQuality=="function"?n.getVideoPlaybackQuality():void 0;return{by:Ue(n),paused:n.paused,muted:n.muted,rs:n.readyState,ct:Math.round((n.currentTime||0)*10)/10,frames:e?.totalVideoFrames,dropped:e?.droppedVideoFrames,w:n.videoWidth||void 0,h:n.videoHeight||void 0}}var Ne="__egCallPeerConnections";function Nt(n=window){let e=n,t=e.RTCPeerConnection;if(e[Ne]||typeof t!="function"||typeof WeakRef!="function")return;let i=new Set,s=class extends t{constructor(...o){super(...o),i.add(new WeakRef(this))}};e.RTCPeerConnection=s,e[Ne]=i}function Ut(n,e=window){let t=e[Ne],i=n.srcObject;if(!t||!i||typeof i.getTracks!="function")return;let s=new Set(i.getTracks());for(let r of t){let o=r.deref();if(!o||o.connectionState==="closed"){t.delete(r);continue}if(o.getReceivers().some(c=>s.has(c.track)))return o}}var fe=class{constructor(e,t,i=Hi,s=()=>Date.now()){this._collect=e;this._send=t;this._opts=i;this._now=s;this._pending=[];this._lastSent=Number.NEGATIVE_INFINITY;this._seq=0;this._t0=0;this._epoch=0;this._chain=Promise.resolve()}get running(){return this._timer!==void 0}start(e="start"){if(this.running){this.event(e);return}this._t0=this._now(),this._seq=0,this._lastSent=Number.NEGATIVE_INFINITY,this._timer=setInterval(()=>this._tick(),this._opts.intervalMs),this.event(e)}event(e){if(!this.running)return;this._pending[this._pending.length-1]!==e&&this._pending.length<Oi&&this._pending.push(e);let t=this._lastSent+this._opts.minGapMs-this._now();t<=0?this._flush():this._flushTimer||(this._flushTimer=setTimeout(()=>{this._flushTimer=void 0,this._flush()},t))}stop(e="stop"){this.running&&(clearInterval(this._timer),this._timer=void 0,this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0,this._pending.push(e),this._flush())}cancel(){this._timer&&clearInterval(this._timer),this._timer=void 0,this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0,this._pending=[],this._epoch++}_tick(){this._now()-this._lastSent<this._opts.minGapMs||this._flush()}_flush(){this._flushTimer&&clearTimeout(this._flushTimer),this._flushTimer=void 0;let e=this._pending;this._pending=[],this._lastSent=this._now();let t=++this._seq,i=(this._lastSent-this._t0)/1e3,s=this._epoch;this._chain=this._chain.then(()=>this._emit(e,t,i,s))}async _emit(e,t,i,s){if(s!==this._epoch)return;let r;try{r=await this._collect()}catch{r={collect_error:!0}}if(s!==this._epoch)return;let o=De({seq:t,t:Math.round(i*10)/10,ev:e,...r});try{await this._send(Li+JSON.stringify(o))}catch{}}};var zi=new Set(["slide","hold","tap"]);function zt(n,e){return n&&zi.has(n)?n:e?"slide":"hold"}function Vt(){return typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(pointer: coarse)").matches}var Vi=["media","call"],Ii=500,ji=["pause","playing","waiting","stalled","error","emptied"],me=new Set(["ringing","connecting","active","error"]),Bi=6e3,Wi=3e3,It=3e4,qi=2500,y=class extends b{constructor(){super();this._config={};this._muted=!1;this._audioBlocked=!1;this._compactVideoLive=!1;this._micActive=!1;this._micPerm="unknown";this._openStatus="idle";this._now=Date.now();this._ringingSince=0;this._errDismissed=new Set;this._endedEntity="";this._endedDuration="";this._doorbells=[];this._openAction="hold";this._prevKey="";this._detached=!1;this._activeGen=0;this._prevPhases=new Map;this._mic=new pe(()=>this.hass?.connection,()=>{this._micActive=this._mic.engaged,this.requestUpdate()});this._diag=new fe(()=>this._collectDiag(),t=>this.hass?.callService("system_log","write",{message:t,level:"info",logger:Tt}));this._diagVideos=new WeakSet;this._downlink=new he(()=>this.hass?.connection,()=>{this._audioBlocked=this._downlink.blocked,this.requestUpdate()});this._clearEnded=()=>{this._endedHide&&(clearTimeout(this._endedHide),this._endedHide=void 0),this._endedEntity="",this.requestUpdate()};this._unmute=()=>{this._downlink.prime(),this._muted=!1,this._downlink.setMuted(!1)};this._answer=()=>{this._config.layout!=="compact"&&this._downlink.prime(),this._diagStart("answer_tap"),this.hass?.callService("elektronny_gorod","answer")};this._hangup=()=>{this._diagEvent("hangup_tap"),this.hass?.callService("elektronny_gorod","hangup")};this._toggleMute=()=>{this._downlink.prime(),this._muted=!this._muted,this._downlink.setMuted(this._muted)};this._toggleMic=async()=>{this._mic.engaged?this._mic.stop():await this._mic.start(),this._micPerm=await this._mic.queryPermission()};this._open=async()=>{let t=this._active?.lock;if(!(!t||!this.hass)){this._openStatus="opening";try{await this.hass.callService("lock","unlock",{entity_id:t}),this._openStatus="opened"}catch{this._openStatus="error"}this._openReset&&clearTimeout(this._openReset),this._openReset=window.setTimeout(()=>{this._openStatus="idle",this.requestUpdate()},Wi)}};this._dismiss=()=>{this.dispatchEvent(new CustomEvent("eg-dismiss",{bubbles:!0,composed:!0}))};this._retry=()=>{this._answer()};this._onCompactVideoLive=t=>{this._compactVideoLive=t.detail.live,this._onDiagVideoLive(t)};this._onDiagWsReady=()=>this._diagEvent("ws_ready");this._onDiagWsDisconnected=()=>this._diagEvent("ws_disconnected");this._onDiagVisibility=()=>this._diagEvent(`vis_${document.visibilityState}`);this._onDiagPageHide=()=>this._diagStop("pagehide");this._onDiagVideoLive=t=>{this._diagEvent(t.detail.live?"video_live":"video_stall")};this._onDiagVideo=t=>{this._diagEvent(t.detail.name)};this._mic.onCapture=t=>this._downlink.setCapture(t)}setConfig(t){let i=t?.doorbells??(t?.call_state?[{call_state:t.call_state,doorbell_camera:t.doorbell_camera,lock:t.lock,name:t.name,address:t.address}]:[]);if(!i.length||i.some(r=>!r.call_state))throw new Error("eg-intercom-call-card: \u0443\u043A\u0430\u0436\u0438\u0442\u0435 'doorbells' (\u0441 call_state) \u0438\u043B\u0438 'call_state'");let s=t.guest_audio_route??"media";if(!Vi.includes(s))throw new Error("eg-intercom-call-card: guest_audio_route \u2014 'media' \u0438\u043B\u0438 'call'");this._config=t,this._doorbells=i,this._downlink.setRoute(s),t.diagnostics===!1?this._diagStop("",!1):typeof window<"u"&&Nt(),this._openAction=zt(t.open_action,Vt())}getCardSize(){return 8}static getStubConfig(){return{camera:"",doorbells:[{call_state:"",doorbell_camera:"",lock:""}]}}connectedCallback(){super.connectedCallback(),this._detached&&(this._detached=!1,this._endedEntity&&this._clearEnded(),this._prevKey="",this._syncPhase(!0))}disconnectedCallback(){super.disconnectedCallback(),this._detached=!0,this._activeGen++,this._diagStop("card_removed"),this._mic.stop(),this._downlink.dispose(),this._stopTick(),this._errHide&&clearTimeout(this._errHide),this._openReset&&clearTimeout(this._openReset),this._endedHide&&clearTimeout(this._endedHide)}_phaseOf(t){let i=this.hass?.states[t.call_state]?.state;return ht(i)}get _active(){let t=this._doorbells.find(i=>me.has(this._phaseOf(i))&&!this._errDismissed.has(i.call_state));if(t)return t;if(this._endedEntity)return this._doorbells.find(i=>i.call_state===this._endedEntity)}get _phase(){let t=this._active;if(!t)return"idle";let i=this._phaseOf(t);return me.has(i)?i:t.call_state===this._endedEntity?"ended":"idle"}get _intercomName(){let t=this._active;if(t?.name)return t.name;let s=(t?this.hass?.states[t.call_state]?.attributes:void 0)?.intercom_name;return(typeof s=="string"?s.replace(/\s+/g," ").trim():"")||this._config.name||_(this._lang).nameFallback}get _address(){return this._active?.address??this._config.address??""}get _lang(){return ae(this.hass)}get _startedAtMs(){let t=this._active,i=t?this.hass?.states[t.call_state]?.attributes?.started_at:void 0;if(typeof i!="string")return;let s=Date.parse(i);return Number.isNaN(s)?void 0:s}willUpdate(t){if(t.has("hass")){for(let i of this._doorbells){let s=this._phaseOf(i),r=this._prevPhases.get(i.call_state);this._prevPhases.set(i.call_state,s),this._errDismissed.has(i.call_state)&&s!=="error"&&this._errDismissed.delete(i.call_state),s==="ended"&&r!==void 0&&me.has(r)&&r!=="error"&&!this._detached&&this._enterEnded(i),this._endedEntity===i.call_state&&me.has(s)&&this._clearEnded()}this._detached||this._syncPhase(!1)}}_syncPhase(t){let i=this._active,s=i?`${i.call_state}|${this._phase}`:"idle";s!==this._prevKey&&(this._prevKey=s,this._onPhase(this._phase,i,t))}_enterEnded(t){this._endedDuration=this._durationOf(t),this._endedEntity=t.call_state,this._endedHide&&clearTimeout(this._endedHide),this._endedHide=window.setTimeout(()=>this._clearEnded(),qi)}_durationOf(t){let i=this.hass?.states[t.call_state]?.attributes?.started_at;if(typeof i!="string")return"";let s=Date.parse(i);return Number.isNaN(s)?"":this._mmss(Math.max(0,Math.floor((Date.now()-s)/1e3)))}_onPhase(t,i,s=!1){t==="active"?this._diagStart("phase_active"):t==="connecting"?this._diagEvent("phase_connecting"):t!=="ringing"&&this._diagStop(`phase_${t}`),t==="active"?this._enterActive(s):t==="ringing"?(this._ringingSince=Date.now(),this._startTick()):this._exitActive(),t==="error"&&i&&this._scheduleErrDismiss(i.call_state),(t==="idle"||t==="ringing")&&(this._openStatus="idle")}async _enterActive(t=!1){let i=++this._activeGen,s=()=>i===this._activeGen&&this.isConnected&&this._phase==="active";if(t||(this._muted=!1),this._config.layout!=="compact"&&(this._downlink.setMuted(this._muted),this._downlink.start()),this._startTick(),this._config.mic===!1||(this._micPerm=await this._mic.queryPermission(),!s()))return;if(this._config.mic_autostart!==!1&&$t(this._micPerm,this._mic.secure,this._mic.hasGrantedBefore())){if(await this._mic.start(),!s())return;this._micPerm=await this._mic.queryPermission()}}_exitActive(){this._activeGen++,this._mic.stop(),this._downlink.stop(),this._stopTick(),this._audioBlocked=!1}_startTick(){this._stopTick(),this._now=Date.now(),this._tick=window.setInterval(()=>{this._now=Date.now()},1e3)}_stopTick(){this._tick&&(clearInterval(this._tick),this._tick=void 0)}_scheduleErrDismiss(t){this._errHide&&clearTimeout(this._errHide),this._errHide=window.setTimeout(()=>{this._errDismissed=new Set(this._errDismissed).add(t),this.requestUpdate()},Bi)}_timerText(){let t=this._startedAtMs;if(t===void 0)return"";let i=Math.max(0,Math.floor((this._now-t)/1e3));return this._mmss(i)}_mmss(t){let i=String(Math.floor(t/60)).padStart(2,"0"),s=String(t%60).padStart(2,"0");return`${i}:${s}`}_answerWindow(){if(!this._ringingSince)return{text:"",fraction:0};let t=Math.max(0,It-(this._now-this._ringingSince)),i=Math.ceil(t/1e3);return{text:`${Math.floor(i/60)}:${String(i%60).padStart(2,"0")}`,fraction:t/It}}_stageState(t,i,s){return _t({ended:s==="ended",isError:t.isError,callCamera:i!==void 0&&i===this._config.camera,answered:s==="active",cam:i?this.hass?.states[i]:void 0})}get _micBanner(){return this._config.mic===!1||this._phase!=="active"||this._micActive?"none":St(this._mic.secure,this._micPerm,this._mic.hasGrantedBefore())}get _micBlocked(){return!this._mic.secure||this._micPerm==="denied"}render(){let t=this._active;if(!t)return this._renderIdle();let i=this._phase,s=gt(i),r=ft(s.video,{camera:this._config.camera,doorbell_camera:t.doorbell_camera});if(this._config.layout==="compact")return this._renderCompact(t,i,s,r);let o=this._stageState(s,r,i);return l`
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
            ${(()=>{let c=this._micBanner;return c!=="none"?this._renderMicBanner(c):u})()}
            <div class="open-area">
              ${s.showOpen?this._renderOpen():u}
            </div>
            ${this._renderActions(s)}
          </div>
        </div>
      </ha-card>
    `}_renderHeader(){let t=this._address;return l`
      <header>
        <div class="hgroup">
          <span class="name" title=${this._intercomName}>${this._intercomName}</span>
          ${t?l`<span class="addr">${t}</span>`:u}
        </div>
        <button class="close" @click=${this._dismiss} aria-label=${_(this._lang).minimize}>
          <eg-icon name="x"></eg-icon>
        </button>
      </header>
    `}_renderStatus(t,i){let s=t.showTimer&&this._config.timer!=="off",r=t.showAnswerWindow?this._answerWindow():null;return l`
      <div class="statusrow">
        <div class="strow">
          <span class="badge" style="--badge:${Pe(i)}">
            <span class="dot" aria-hidden="true"></span>
            <span>${_(this._lang).status[i]??""}</span>
          </span>
          ${r?l`<span class="countdown"><eg-icon name="timer"></eg-icon>${r.text}</span>`:s?l`<span class="timer">${this._timerText()}</span>`:i==="ended"&&this._endedDuration?l`<span class="timer ended-dur">${this._endedDuration}</span>`:u}
        </div>
        ${r?l`<div class="window"><div class="fill" style="width:${r.fraction*100}%"></div></div>`:u}
      </div>
    `}_doorbellNames(){return this._doorbells.map(t=>{let i=this.hass?.states[t.call_state]?.attributes?.intercom_name;return t.name??(typeof i=="string"?i:"")}).filter(Boolean)}_renderIdle(){let t=this._doorbellNames();return l`
      <ha-card class="idle">
        <div class="idle-box" role="status">
          <div class="idle-ico"><eg-icon name="door-closed"></eg-icon></div>
          <div class="idle-title">${this._config.idle_text??_(this._lang).idle.title}</div>
          <div class="idle-sub">${_(this._lang).idle.sub}</div>
          ${t.length?l`<div class="idle-chips">
                ${t.map(i=>l`<span class="chip"><eg-icon name="door-open"></eg-icon>${i}</span>`)}
              </div>`:u}
        </div>
      </ha-card>
    `}_renderCompact(t,i,s,r){let o=this._stageState(s,r,i);return l`
      <ha-card class="compact phase-${i}">
        <div class="cx-thumb">
          ${vt(o)?l`<eg-call-video
                .hass=${this.hass}
                .entity=${r}
                @video-live=${this._onCompactVideoLive}
                @video-diag=${this._onDiagVideo}
              ></eg-call-video>`:u}
          ${o==="live"&&this._compactVideoLive?l`<span class="cx-live">LIVE</span>`:u}
        </div>
        <div class="cx-info">
          <span class="cx-name" title=${this._intercomName}>${this._intercomName}</span>
          <span class="cx-status" style="--badge:${Pe(i)}">
            <span class="cx-dot" aria-hidden="true"></span>
            <span>${this._compactStatus(i)}</span>
          </span>
        </div>
        <div class="cx-btns">
          ${s.showOpen&&t.lock?this._quickBtn("key-round",_(this._lang).open.slide,this._open,"q-open"):u}
          ${s.actions.map(c=>this._quickAction(c))}
        </div>
      </ha-card>
    `}get _diagEnabled(){return this._config.diagnostics!==!1}_diagStart(t){if(this._diagEnabled){if(!this._diag.running){this._downlink.onEvent=s=>this._diagEvent(s),this._mic.onEvent=s=>this._diagEvent(s);let i=this.hass?.connection;i?.addEventListener?.("ready",this._onDiagWsReady),i?.addEventListener?.("disconnected",this._onDiagWsDisconnected),this._diagConn=i,document.addEventListener("visibilitychange",this._onDiagVisibility),window.addEventListener("pagehide",this._onDiagPageHide)}this._diag.start(t)}}_diagEvent(t){this._diagEnabled&&this._diag.event(t)}_diagStop(t,i=!0){if(!i)this._diag.cancel();else if(this._diag.running)this._diag.stop(t);else return;this._downlink.onEvent=void 0,this._mic.onEvent=void 0,this._diagConn?.removeEventListener?.("ready",this._onDiagWsReady),this._diagConn?.removeEventListener?.("disconnected",this._onDiagWsDisconnected),this._diagConn=void 0,document.removeEventListener("visibilitychange",this._onDiagVisibility),window.removeEventListener("pagehide",this._onDiagPageHide)}async _collectDiag(){let t=this.shadowRoot,i=t?de(t):[];for(let r of i){if(this._diagVideos.has(r))continue;this._diagVideos.add(r);let o=Ue(r);for(let c of ji)r.addEventListener(c,()=>this._diagEvent(`v_${c}_${o}`))}let s;for(let r of i){let o=Ut(r);if(o){s={conn:o.connectionState,ice:o.iceConnectionState};try{let c=await Promise.race([o.getStats(),new Promise(a=>setTimeout(()=>a(void 0),Ii))]);c&&Object.assign(s,Mt(c.values()))}catch{s.stats_error=!0}break}}return{ph:this._phase,vis:document.visibilityState,ua:Pt(navigator.userAgent??""),stream:t?Ot(t):[],video:i.map(Dt),rtc:s,dl:this._downlink.stats(),ul:this._mic.stats()}}_quickAction(t){let i=_(this._lang).action;switch(t){case"accept":return this._quickBtn("phone",i.accept,this._answer,"q-accept");case"reject":case"cancel":case"hangup":return this._quickBtn("phone-off",i.hangup,this._hangup,"q-reject");case"close":return this._quickBtn("x",i.close,this._clearEnded,"");default:return u}}_quickBtn(t,i,s,r){return l`
      <button class="q-btn ${r}" @click=${s} aria-label=${i}>
        <eg-icon name=${t}></eg-icon>
      </button>
    `}_compactStatus(t){let i=_(this._lang).compact;return t==="ringing"?`${i.call} \xB7 ${this._answerWindow().text}`:t==="active"?`${i.talk} \xB7 ${this._timerText()}`:t==="connecting"?i.connecting:t==="ended"?this._endedDuration?`${i.ended} \xB7 ${this._endedDuration}`:i.ended:t==="error"?i.error:""}_renderMicBanner(t){let i=_(this._lang).micBanner[t];return l`
      <div class="mic-banner" role="alert">
        <eg-icon name="mic-off"></eg-icon>
        <div class="mb-text">
          <span class="mb-title">${i.title}</span>
          <span class="mb-sub">${i.sub}</span>
        </div>
        ${i.cta?l`<button class="mb-btn" @click=${this._toggleMic}>${i.cta}</button>`:u}
      </div>
    `}_renderOpen(){return l`
      <eg-open-control
        .mode=${this._openAction}
        .status=${this._openStatus}
        .uiLang=${this._lang}
        ?disabled=${!this._active?.lock}
        @open=${this._open}
      ></eg-open-control>
    `}_circle(t,i,s,r=""){return l`
      <button class="circle ${r}" @click=${s} aria-label=${i}>
        <span class="ic"><eg-icon name=${t}></eg-icon></span>
        <small>${i}</small>
      </button>
    `}_renderActions(t){return l`<div class="actions">${t.actions.map(i=>this._renderAction(i))}</div>`}_renderAction(t){let i=_(this._lang).action;switch(t){case"accept":return this._circle("phone",i.accept,this._answer,"accept");case"reject":return this._circle("phone-off",i.reject,this._hangup,"reject");case"cancel":return this._circle("phone-off",i.cancel,this._hangup,"reject");case"connecting":return this._spinnerBtn(i.connecting);case"mic":return this._config.mic===!1?u:this._renderMic();case"sound":return this._audioBlocked?this._circle("volume-x",i.soundOff,this._unmute,"warn"):this._circle(this._muted?"volume-x":"volume-2",i.sound,this._toggleMute);case"hangup":return this._circle("phone-off",i.hangup,this._hangup,"reject");case"retry":return this._circle("refresh-cw",i.retry,this._retry,"retry");case"close":return this._circle("x",i.close,this._clearEnded);default:return u}}_spinnerBtn(t){return l`
      <div class="circle spinner-btn" role="status" aria-label=${t} aria-busy="true">
        <span class="ic"><eg-icon class="spin" name="loader-circle"></eg-icon></span>
        <small>${t}</small>
      </div>
    `}_renderMic(){let t=_(this._lang).action;if(this._micBlocked)return this._circle("mic-off",t.micNoAccess,this._toggleMic,"mic-blocked");let i=this._micActive?"mic":"mic-off",s=this._micActive?t.micOff:t.micOn;return l`<button class="circle" @click=${this._toggleMic} aria-label=${s}>
      <span class="ic"><eg-icon name=${i}></eg-icon></span><small>${t.mic}</small>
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
