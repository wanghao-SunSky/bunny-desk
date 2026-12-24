import { createRequire as __mavis_cR } from "module"; import { basename as __mavis_basename, dirname as __mavis_dirname, join as __mavis_join } from "path"; import { fileURLToPath as __mavis_fileURLToPath, pathToFileURL as __mavis_pathToFileURL } from "url"; const __mavis_tuiCurrentModuleDir = __mavis_dirname(__mavis_fileURLToPath(import.meta.url)); const __mavis_tuiPackageRoot = __mavis_basename(__mavis_tuiCurrentModuleDir) === "chunks" ? __mavis_dirname(__mavis_tuiCurrentModuleDir) : __mavis_tuiCurrentModuleDir; const __mavis_tuiPackageEntryUrl = __mavis_pathToFileURL(__mavis_join(__mavis_tuiPackageRoot, "cli.js")).href; const require = __mavis_cR(__mavis_tuiPackageEntryUrl); const __dirname = __mavis_tuiPackageRoot;
const __bunnyDeskLocalOnly = async () => { throw new Error("Bunny Desk has no remote transport"); };
var rr=Object.defineProperty;var V=(e,r,n)=>()=>{if(n)throw n[0];try{return e&&(r=e(e=0)),r}catch(t){throw n=[t],t}};var _e=(e,r)=>{for(var n in r)rr(e,n,{get:r[n],enumerable:true})};var L,ve,re,F,U;var ne=V(()=>{"use strict";L={JS_EVAL_TYPE_GLOBAL:0,JS_EVAL_TYPE_MODULE:1,JS_EVAL_TYPE_DIRECT:2,JS_EVAL_TYPE_INDIRECT:3,JS_EVAL_TYPE_MASK:3,JS_EVAL_FLAG_STRICT:8,JS_EVAL_FLAG_STRIP:16,JS_EVAL_FLAG_COMPILE_ONLY:32,JS_EVAL_FLAG_BACKTRACE_BARRIER:64};ve={BaseObjects:1,Date:2,Eval:4,StringNormalize:8,RegExp:16,RegExpCompiler:32,JSON:64,Proxy:128,MapSet:256,TypedArrays:512,Promise:1024,BigInt:2048,BigFloat:4096,BigDecimal:8192,OperatorOverloading:16384,BignumExt:32768};re={Pending:0,Fulfilled:1,Rejected:2};F={JS_GPN_STRING_MASK:1,JS_GPN_SYMBOL_MASK:2,JS_GPN_PRIVATE_MASK:4,JS_GPN_ENUM_ONLY:16,JS_GPN_SET_ENUM:32,QTS_GPN_NUMBER_MASK:64,QTS_STANDARD_COMPLIANT_NUMBER:128};U={IsStrictlyEqual:0,IsSameValue:1,IsSameValueZero:2}});function W(...e){ke&&console.error("quickjs-emscripten:",...e)}function*ht(e){return yield e}function lr(e){return ht(Ae(e))}function ot(e,r){return(...n)=>{let t=r.call(e,Ee,...n);return Ae(t)}}function ur(e,r){let n=r.call(e,Ee);return Ae(n)}function Ae(e){function r(n){return n.done?n.value:n.value instanceof Promise?n.value.then(t=>r(e.next(t)),t=>r(e.throw(t))):r(e.next(n.value))}return r(e.next())}function Te(e,r){let n;try{e.dispose()}catch(t){n=t}if(r&&n)throw Object.assign(r,{message:`${r.message}
 Then, failed to dispose scope: ${n.message}`,disposeError:n}),r;if(r||n)throw r||n}function cr(e){let r=e?Array.from(e):[];function n(){return r.forEach(s=>s.alive?s.dispose():void 0)}function t(){return r.some(s=>s.alive)}return Object.defineProperty(r,Pe,{configurable:true,enumerable:false,value:n}),Object.defineProperty(r,"dispose",{configurable:true,enumerable:false,value:n}),Object.defineProperty(r,"alive",{configurable:true,enumerable:false,get:t}),r}function ie(e){return!!(e&&(typeof e=="object"||typeof e=="function")&&"alive"in e&&typeof e.alive=="boolean"&&"dispose"in e&&typeof e.dispose=="function")}function hr(e){if(!e)return 0;let r=0;for(let[n,t]of Object.entries(e)){if(!(n in ve))throw new pt(n);t&&(r|=ve[n])}return r}function fr(e){if(typeof e=="number")return e;if(e===void 0)return 0;let{type:r,strict:n,strip:t,compileOnly:s,backtraceBarrier:l}=e,c=0;return r==="global"&&(c|=L.JS_EVAL_TYPE_GLOBAL),r==="module"&&(c|=L.JS_EVAL_TYPE_MODULE),n&&(c|=L.JS_EVAL_FLAG_STRICT),t&&(c|=L.JS_EVAL_FLAG_STRIP),s&&(c|=L.JS_EVAL_FLAG_COMPILE_ONLY),l&&(c|=L.JS_EVAL_FLAG_BACKTRACE_BARRIER),c}function gr(e){if(typeof e=="number")return e;if(e===void 0)return 0;let{strings:r,symbols:n,quickjsPrivate:t,onlyEnumerable:s,numbers:l,numbersAsStrings:c}=e,p=0;return r&&(p|=F.JS_GPN_STRING_MASK),n&&(p|=F.JS_GPN_SYMBOL_MASK),t&&(p|=F.JS_GPN_PRIVATE_MASK),s&&(p|=F.JS_GPN_ENUM_ONLY),l&&(p|=F.QTS_GPN_NUMBER_MASK),c&&(p|=F.QTS_STANDARD_COMPLIANT_NUMBER),p}function Sr(...e){let r=[];for(let n of e)n!==void 0&&(r=r.concat(n));return r}function Re(e,r){r.interruptHandler&&e.setInterruptHandler(r.interruptHandler),r.maxStackSizeBytes!==void 0&&e.setMaxStackSize(r.maxStackSizeBytes),r.memoryLimitBytes!==void 0&&e.setMemoryLimit(r.memoryLimitBytes)}function Oe(e,r){r.moduleLoader&&e.setModuleLoader(r.moduleLoader),r.shouldInterrupt&&e.setInterruptHandler(r.shouldInterrupt),r.memoryLimitBytes!==void 0&&e.setMemoryLimit(r.memoryLimitBytes),r.maxStackSizeBytes!==void 0&&e.setMaxStackSize(r.maxStackSizeBytes)}var nr,or,ke,ir,xe,at,Qe,lt,ut,ct,sr,ar,pt,dt,mt,Ee,R,Pe,it,_,N,st,k,Ie,pr,dr,H,mr,St,zr,wr,yr,br,_r,vr,Me,wt;var yt=V(()=>{"use strict";ne();ne();nr=Object.defineProperty;or=(e,r)=>{for(var n in r)nr(e,n,{get:r[n],enumerable:true})};ke=false;ir={};or(ir,{QuickJSAsyncifyError:()=>ut,QuickJSAsyncifySuspended:()=>ct,QuickJSEmptyGetOwnPropertyNames:()=>mt,QuickJSEmscriptenModuleError:()=>ar,QuickJSMemoryLeakDetected:()=>sr,QuickJSNotImplemented:()=>lt,QuickJSPromisePending:()=>dt,QuickJSUnknownIntrinsic:()=>pt,QuickJSUnwrapError:()=>xe,QuickJSUseAfterFree:()=>Qe,QuickJSWrongOwner:()=>at});xe=class extends Error{constructor(e,r){let n=typeof e=="object"&&e&&"message"in e?String(e.message):String(e);super(n);this.cause=e;this.context=r;this.name="QuickJSUnwrapError"}};at=class extends Error{constructor(){super(...arguments);this.name="QuickJSWrongOwner"}};Qe=class extends Error{constructor(){super(...arguments);this.name="QuickJSUseAfterFree"}};lt=class extends Error{constructor(){super(...arguments);this.name="QuickJSNotImplemented"}};ut=class extends Error{constructor(){super(...arguments);this.name="QuickJSAsyncifyError"}};ct=class extends Error{constructor(){super(...arguments);this.name="QuickJSAsyncifySuspended"}};sr=class extends Error{constructor(){super(...arguments);this.name="QuickJSMemoryLeakDetected"}};ar=class extends Error{constructor(){super(...arguments);this.name="QuickJSEmscriptenModuleError"}};pt=class extends TypeError{constructor(){super(...arguments);this.name="QuickJSUnknownIntrinsic"}};dt=class extends Error{constructor(){super(...arguments);this.name="QuickJSPromisePending"}};mt=class extends Error{constructor(){super(...arguments);this.name="QuickJSEmptyGetOwnPropertyNames"}};Ee=ht;Ee.of=lr;R=class{[Symbol.dispose](){return this.dispose()}};Pe=Symbol.dispose??Symbol.for("Symbol.dispose");it=R.prototype;it[Pe]||(it[Pe]=function(){return this.dispose()});_=class ft extends R{constructor(r,n,t,s){super();this._value=r;this.copier=n;this.disposer=t;this._owner=s;this._alive=true;this._constructorStack=ke?new Error("Lifetime constructed").stack:void 0}get alive(){return this._alive}get value(){return this.assertAlive(),this._value}get owner(){return this._owner}get dupable(){return!!this.copier}dup(){if(this.assertAlive(),!this.copier)throw new Error("Non-dupable lifetime");return new ft(this.copier(this._value),this.copier,this.disposer,this._owner)}consume(r){this.assertAlive();let n=r(this);return this.dispose(),n}map(r){return this.assertAlive(),r(this)}tap(r){return r(this),this}dispose(){this.assertAlive(),this.disposer&&this.disposer(this._value),this._alive=false}assertAlive(){if(!this.alive)throw this._constructorStack?new Qe(`Lifetime not alive
${this._constructorStack}
Lifetime used`):new Qe("Lifetime not alive")}};N=class extends _{constructor(e,r){super(e,void 0,void 0,r)}get dupable(){return true}dup(){return this}dispose(){}};st=class extends _{constructor(e,r,n,t){super(e,r,n,t)}dispose(){this._alive=false}};k=class oe extends R{constructor(){super(...arguments);this._disposables=new _(new Set);this.manage=r=>(this._disposables.value.add(r),r)}static withScope(r){let n=new oe,t;try{return r(n)}catch(s){throw t=s,s}finally{Te(n,t)}}static withScopeMaybeAsync(r,n){return ur(void 0,function*(t){let s=new oe,l;try{return yield*t.of(n.call(r,t,s))}catch(c){throw l=c,c}finally{Te(s,l)}})}static async withScopeAsync(r){let n=new oe,t;try{return await r(n)}catch(s){throw t=s,s}finally{Te(n,t)}}get alive(){return this._disposables.alive}dispose(){let r=Array.from(this._disposables.value.values()).reverse();for(let n of r)n.alive&&n.dispose();this._disposables.dispose()}};Ie=class gt extends R{static success(r){return new pr(r)}static fail(r,n){return new dr(r,n)}static is(r){return r instanceof gt}};pr=class extends Ie{constructor(e){super();this.value=e}get alive(){return ie(this.value)?this.value.alive:true}dispose(){ie(this.value)&&this.value.dispose()}unwrap(){return this.value}unwrapOr(e){return this.value}};dr=class extends Ie{constructor(e,r){super();this.error=e;this.onUnwrap=r}get alive(){return ie(this.error)?this.error.alive:true}dispose(){ie(this.error)&&this.error.dispose()}unwrap(){throw this.onUnwrap(this),this.error}unwrapOr(e){return e}};H=Ie;mr=class extends R{constructor(e){super();this.resolve=r=>{this.resolveHandle.alive&&(this.context.unwrapResult(this.context.callFunction(this.resolveHandle,this.context.undefined,r||this.context.undefined)).dispose(),this.disposeResolvers(),this.onSettled())};this.reject=r=>{this.rejectHandle.alive&&(this.context.unwrapResult(this.context.callFunction(this.rejectHandle,this.context.undefined,r||this.context.undefined)).dispose(),this.disposeResolvers(),this.onSettled())};this.dispose=()=>{this.handle.alive&&this.handle.dispose(),this.disposeResolvers()};this.context=e.context,this.owner=e.context.runtime,this.handle=e.promiseHandle,this.settled=new Promise(r=>{this.onSettled=r}),this.resolveHandle=e.resolveHandle,this.rejectHandle=e.rejectHandle}get alive(){return this.handle.alive||this.resolveHandle.alive||this.rejectHandle.alive}disposeResolvers(){this.resolveHandle.alive&&this.resolveHandle.dispose(),this.rejectHandle.alive&&this.rejectHandle.dispose()}};St=class{constructor(e){this.module=e}toPointerArray(e){let r=new Int32Array(e.map(s=>s.value)),n=r.length*r.BYTES_PER_ELEMENT,t=this.module._malloc(n);return new Uint8Array(this.module.HEAPU8.buffer,t,n).set(new Uint8Array(r.buffer)),new _(t,void 0,s=>this.module._free(s))}newTypedArray(e,r){let n=new e(new Array(r).fill(0)),t=n.length*n.BYTES_PER_ELEMENT,s=this.module._malloc(t),l=new e(this.module.HEAPU8.buffer,s,r);return l.set(n),new _({typedArray:l,ptr:s},void 0,c=>this.module._free(c.ptr))}newMutablePointerArray(e){return this.newTypedArray(Int32Array,e)}newHeapCharPointer(e){let r=this.module.lengthBytesUTF8(e),n=r+1,t=this.module._malloc(n);return this.module.stringToUTF8(e,t,n),new _({ptr:t,strlen:r},void 0,s=>this.module._free(s.ptr))}newHeapBufferPointer(e){let r=e.byteLength,n=this.module._malloc(r);return this.module.HEAPU8.set(e,n),new _({pointer:n,numBytes:r},void 0,t=>this.module._free(t.pointer))}consumeHeapCharPointer(e){let r=this.module.UTF8ToString(e);return this.module._free(e),r}};zr=Object.freeze({BaseObjects:true,Date:true,Eval:true,StringNormalize:true,RegExp:true,JSON:true,Proxy:true,MapSet:true,TypedArrays:true,Promise:true});wr=class extends R{constructor(e,r){super();this.handle=e;this.context=r;this._isDone=false;this.owner=r.runtime}[Symbol.iterator](){return this}next(e){if(!this.alive||this._isDone)return{done:true,value:void 0};let r=this._next??(this._next=this.context.getProp(this.handle,"next"));return this.callIteratorMethod(r,e)}return(e){if(!this.alive)return{done:true,value:void 0};let r=this.context.getProp(this.handle,"return");if(r===this.context.undefined&&e===void 0)return this.dispose(),{done:true,value:void 0};let n=this.callIteratorMethod(r,e);return r.dispose(),this.dispose(),n}throw(e){if(!this.alive)return{done:true,value:void 0};let r=e instanceof _?e:this.context.newError(e),n=this.context.getProp(this.handle,"throw"),t=this.callIteratorMethod(n,e);return r.alive&&r.dispose(),n.dispose(),this.dispose(),t}get alive(){return this.handle.alive}dispose(){this._isDone=true,this.handle.dispose(),this._next?.dispose()}callIteratorMethod(e,r){let n=r?this.context.callFunction(e,this.handle,r):this.context.callFunction(e,this.handle);if(n.error)return this.dispose(),{value:n};let t=this.context.getProp(n.value,"done").consume(l=>this.context.dump(l));if(t)return n.value.dispose(),this.dispose(),{done:t,value:void 0};let s=this.context.getProp(n.value,"value");return n.value.dispose(),{value:H.success(s),done:t}}};yr=class extends St{constructor(e){super(e.module);this.scope=new k;this.copyJSValue=r=>this.ffi.QTS_DupValuePointer(this.ctx.value,r);this.freeJSValue=r=>{this.ffi.QTS_FreeValuePointer(this.ctx.value,r)};e.ownedLifetimes?.forEach(r=>this.scope.manage(r)),this.owner=e.owner,this.module=e.module,this.ffi=e.ffi,this.rt=e.rt,this.ctx=this.scope.manage(e.ctx)}get alive(){return this.scope.alive}dispose(){return this.scope.dispose()}[Symbol.dispose](){return this.dispose()}manage(e){return this.scope.manage(e)}consumeJSCharPointer(e){let r=this.module.UTF8ToString(e);return this.ffi.QTS_FreeCString(this.ctx.value,e),r}heapValueHandle(e){return new _(e,this.copyJSValue,this.freeJSValue,this.owner)}staticHeapValueHandle(e){return this.manage(this.heapValueHandle(e)),new N(e,this.owner)}};br=class extends R{constructor(e){super();this._undefined=void 0;this._null=void 0;this._false=void 0;this._true=void 0;this._global=void 0;this._BigInt=void 0;this._Symbol=void 0;this._SymbolIterator=void 0;this._SymbolAsyncIterator=void 0;this.fnNextId=-32768;this.fnMaps=new Map;this.cToHostCallbacks={callFunction:(r,n,t,s,l)=>{if(r!==this.ctx.value)throw new Error("QuickJSContext instance received C -> JS call with mismatched ctx");let c=this.getFunction(l);if(!c)throw new Error(`QuickJSContext had no callback with id ${l}`);return k.withScopeMaybeAsync(this,function*(p,h){let w=h.manage(new st(n,this.memory.copyJSValue,this.memory.freeJSValue,this.runtime)),v=new Array(t);for(let S=0;S<t;S++){let A=this.ffi.QTS_ArgvGetJSValueConstPointer(s,S);v[S]=h.manage(new st(A,this.memory.copyJSValue,this.memory.freeJSValue,this.runtime))}try{let S=yield*p(c.apply(w,v));if(S){if("error"in S&&S.error)throw this.runtime.debugLog("throw error",S.error),S.error;let A=h.manage(S instanceof _?S:S.value);return this.ffi.QTS_DupValuePointer(this.ctx.value,A.value)}return 0}catch(S){return this.errorToHandle(S).consume(A=>this.ffi.QTS_Throw(this.ctx.value,A.value))}})}};this.runtime=e.runtime,this.module=e.module,this.ffi=e.ffi,this.rt=e.rt,this.ctx=e.ctx,this.memory=new yr({...e,owner:this.runtime}),e.callbacks.setContextCallbacks(this.ctx.value,this.cToHostCallbacks),this.dump=this.dump.bind(this),this.getString=this.getString.bind(this),this.getNumber=this.getNumber.bind(this),this.resolvePromise=this.resolvePromise.bind(this),this.uint32Out=this.memory.manage(this.memory.newTypedArray(Uint32Array,1))}get alive(){return this.memory.alive}dispose(){this.memory.dispose()}get undefined(){if(this._undefined)return this._undefined;let e=this.ffi.QTS_GetUndefined();return this._undefined=new N(e)}get null(){if(this._null)return this._null;let e=this.ffi.QTS_GetNull();return this._null=new N(e)}get true(){if(this._true)return this._true;let e=this.ffi.QTS_GetTrue();return this._true=new N(e)}get false(){if(this._false)return this._false;let e=this.ffi.QTS_GetFalse();return this._false=new N(e)}get global(){if(this._global)return this._global;let e=this.ffi.QTS_GetGlobalObject(this.ctx.value);return this._global=this.memory.staticHeapValueHandle(e),this._global}newNumber(e){return this.memory.heapValueHandle(this.ffi.QTS_NewFloat64(this.ctx.value,e))}newString(e){let r=this.memory.newHeapCharPointer(e).consume(n=>this.ffi.QTS_NewString(this.ctx.value,n.value.ptr));return this.memory.heapValueHandle(r)}newUniqueSymbol(e){let r=(typeof e=="symbol"?e.description:e)??"",n=this.memory.newHeapCharPointer(r).consume(t=>this.ffi.QTS_NewSymbol(this.ctx.value,t.value.ptr,0));return this.memory.heapValueHandle(n)}newSymbolFor(e){let r=(typeof e=="symbol"?e.description:e)??"",n=this.memory.newHeapCharPointer(r).consume(t=>this.ffi.QTS_NewSymbol(this.ctx.value,t.value.ptr,1));return this.memory.heapValueHandle(n)}getWellKnownSymbol(e){return this._Symbol??(this._Symbol=this.memory.manage(this.getProp(this.global,"Symbol"))),this.getProp(this._Symbol,e)}newBigInt(e){if(!this._BigInt){let t=this.getProp(this.global,"BigInt");this.memory.manage(t),this._BigInt=new N(t.value,this.runtime)}let r=this._BigInt,n=String(e);return this.newString(n).consume(t=>this.unwrapResult(this.callFunction(r,this.undefined,t)))}newObject(e){e&&this.runtime.assertOwned(e);let r=e?this.ffi.QTS_NewObjectProto(this.ctx.value,e.value):this.ffi.QTS_NewObject(this.ctx.value);return this.memory.heapValueHandle(r)}newArray(){let e=this.ffi.QTS_NewArray(this.ctx.value);return this.memory.heapValueHandle(e)}newArrayBuffer(e){let r=new Uint8Array(e),n=this.memory.newHeapBufferPointer(r),t=this.ffi.QTS_NewArrayBuffer(this.ctx.value,n.value.pointer,r.length);return this.memory.heapValueHandle(t)}newPromise(e){let r=k.withScope(n=>{let t=n.manage(this.memory.newMutablePointerArray(2)),s=this.ffi.QTS_NewPromiseCapability(this.ctx.value,t.value.ptr),l=this.memory.heapValueHandle(s),[c,p]=Array.from(t.value.typedArray).map(h=>this.memory.heapValueHandle(h));return new mr({context:this,promiseHandle:l,resolveHandle:c,rejectHandle:p})});return e&&typeof e=="function"&&(e=new Promise(e)),e&&Promise.resolve(e).then(r.resolve,n=>n instanceof _?r.reject(n):this.newError(n).consume(r.reject)),r}newFunction(e,r){let n=++this.fnNextId;return this.setFunction(n,r),this.memory.heapValueHandle(this.ffi.QTS_NewFunction(this.ctx.value,n,e))}newError(e){let r=this.memory.heapValueHandle(this.ffi.QTS_NewError(this.ctx.value));return e&&typeof e=="object"?(e.name!==void 0&&this.newString(e.name).consume(n=>this.setProp(r,"name",n)),e.message!==void 0&&this.newString(e.message).consume(n=>this.setProp(r,"message",n))):typeof e=="string"?this.newString(e).consume(n=>this.setProp(r,"message",n)):e!==void 0&&this.newString(String(e)).consume(n=>this.setProp(r,"message",n)),r}typeof(e){return this.runtime.assertOwned(e),this.memory.consumeHeapCharPointer(this.ffi.QTS_Typeof(this.ctx.value,e.value))}getNumber(e){return this.runtime.assertOwned(e),this.ffi.QTS_GetFloat64(this.ctx.value,e.value)}getString(e){return this.runtime.assertOwned(e),this.memory.consumeJSCharPointer(this.ffi.QTS_GetString(this.ctx.value,e.value))}getSymbol(e){this.runtime.assertOwned(e);let r=this.memory.consumeJSCharPointer(this.ffi.QTS_GetSymbolDescriptionOrKey(this.ctx.value,e.value));return this.ffi.QTS_IsGlobalSymbol(this.ctx.value,e.value)?Symbol.for(r):Symbol(r)}getBigInt(e){this.runtime.assertOwned(e);let r=this.getString(e);return BigInt(r)}getArrayBuffer(e){this.runtime.assertOwned(e);let r=this.ffi.QTS_GetArrayBufferLength(this.ctx.value,e.value),n=this.ffi.QTS_GetArrayBuffer(this.ctx.value,e.value);if(!n)throw new Error("Couldn't allocate memory to get ArrayBuffer");return new _(this.module.HEAPU8.subarray(n,n+r),void 0,()=>this.module._free(n))}getPromiseState(e){this.runtime.assertOwned(e);let r=this.ffi.QTS_PromiseState(this.ctx.value,e.value);if(r<0)return{type:"fulfilled",value:e,notAPromise:true};if(r===re.Pending)return{type:"pending",get error(){return new dt("Cannot unwrap a pending promise")}};let n=this.ffi.QTS_PromiseResult(this.ctx.value,e.value),t=this.memory.heapValueHandle(n);if(r===re.Fulfilled)return{type:"fulfilled",value:t};if(r===re.Rejected)return{type:"rejected",error:t};throw t.dispose(),new Error(`Unknown JSPromiseStateEnum: ${r}`)}resolvePromise(e){this.runtime.assertOwned(e);let r=k.withScope(n=>{let t=n.manage(this.getProp(this.global,"Promise")),s=n.manage(this.getProp(t,"resolve"));return this.callFunction(s,t,e)});return r.error?Promise.resolve(r):new Promise(n=>{k.withScope(t=>{let s=t.manage(this.newFunction("resolve",h=>{n(this.success(h&&h.dup()))})),l=t.manage(this.newFunction("reject",h=>{n(this.fail(h&&h.dup()))})),c=t.manage(r.value),p=t.manage(this.getProp(c,"then"));this.callFunction(p,c,s,l).unwrap().dispose()})})}isEqual(e,r,n=U.IsStrictlyEqual){if(e===r)return true;this.runtime.assertOwned(e),this.runtime.assertOwned(r);let t=this.ffi.QTS_IsEqual(this.ctx.value,e.value,r.value,n);if(t===-1)throw new lt("WASM variant does not expose equality");return!!t}eq(e,r){return this.isEqual(e,r,U.IsStrictlyEqual)}sameValue(e,r){return this.isEqual(e,r,U.IsSameValue)}sameValueZero(e,r){return this.isEqual(e,r,U.IsSameValueZero)}getProp(e,r){this.runtime.assertOwned(e);let n;return typeof r=="number"&&r>=0?n=this.ffi.QTS_GetPropNumber(this.ctx.value,e.value,r):n=this.borrowPropertyKey(r).consume(t=>this.ffi.QTS_GetProp(this.ctx.value,e.value,t.value)),this.memory.heapValueHandle(n)}getLength(e){if(this.runtime.assertOwned(e),!(this.ffi.QTS_GetLength(this.ctx.value,this.uint32Out.value.ptr,e.value)<0))return this.uint32Out.value.typedArray[0]}getOwnPropertyNames(e,r={strings:true,numbersAsStrings:true}){this.runtime.assertOwned(e),e.value;let n=gr(r);if(n===0)throw new mt("No options set, will return an empty array");return k.withScope(t=>{let s=t.manage(this.memory.newMutablePointerArray(1)),l=this.ffi.QTS_GetOwnPropertyNames(this.ctx.value,s.value.ptr,this.uint32Out.value.ptr,e.value,n);if(l)return this.fail(this.memory.heapValueHandle(l));let c=this.uint32Out.value.typedArray[0],p=s.value.typedArray[0],h=new Uint32Array(this.module.HEAP8.buffer,p,c),w=Array.from(h).map(v=>this.memory.heapValueHandle(v));return this.ffi.QTS_FreeVoidPointer(this.ctx.value,p),this.success(cr(w))})}getIterator(e){let r=this._SymbolIterator??(this._SymbolIterator=this.memory.manage(this.getWellKnownSymbol("iterator")));return k.withScope(n=>{let t=n.manage(this.getProp(e,r)),s=this.callFunction(t,e);return s.error?s:this.success(new wr(s.value,this))})}setProp(e,r,n){this.runtime.assertOwned(e),this.borrowPropertyKey(r).consume(t=>this.ffi.QTS_SetProp(this.ctx.value,e.value,t.value,n.value))}defineProp(e,r,n){this.runtime.assertOwned(e),k.withScope(t=>{let s=t.manage(this.borrowPropertyKey(r)),l=n.value||this.undefined,c=!!n.configurable,p=!!n.enumerable,h=!!n.value,w=n.get?t.manage(this.newFunction(n.get.name,n.get)):this.undefined,v=n.set?t.manage(this.newFunction(n.set.name,n.set)):this.undefined;this.ffi.QTS_DefineProp(this.ctx.value,e.value,s.value,l.value,w.value,v.value,c,p,h)})}callFunction(e,r,...n){this.runtime.assertOwned(e);let t,s=n[0];s===void 0||Array.isArray(s)?t=s??[]:t=n;let l=this.memory.toPointerArray(t).consume(p=>this.ffi.QTS_Call(this.ctx.value,e.value,r.value,t.length,p.value)),c=this.ffi.QTS_ResolveException(this.ctx.value,l);return c?(this.ffi.QTS_FreeValuePointer(this.ctx.value,l),this.fail(this.memory.heapValueHandle(c))):this.success(this.memory.heapValueHandle(l))}callMethod(e,r,n=[]){return this.getProp(e,r).consume(t=>this.callFunction(t,e,n))}evalCode(e,r="eval.js",n){let t=n===void 0?1:0,s=fr(n),l=this.memory.newHeapCharPointer(e).consume(p=>this.ffi.QTS_Eval(this.ctx.value,p.value.ptr,p.value.strlen,r,t,s)),c=this.ffi.QTS_ResolveException(this.ctx.value,l);return c?(this.ffi.QTS_FreeValuePointer(this.ctx.value,l),this.fail(this.memory.heapValueHandle(c))):this.success(this.memory.heapValueHandle(l))}throw(e){return this.errorToHandle(e).consume(r=>this.ffi.QTS_Throw(this.ctx.value,r.value))}borrowPropertyKey(e){return typeof e=="number"?this.newNumber(e):typeof e=="string"?this.newString(e):new N(e.value,this.runtime)}getMemory(e){if(e===this.rt.value)return this.memory;throw new Error("Private API. Cannot get memory from a different runtime")}dump(e){this.runtime.assertOwned(e);let r=this.typeof(e);if(r==="string")return this.getString(e);if(r==="number")return this.getNumber(e);if(r==="bigint")return this.getBigInt(e);if(r==="undefined")return;if(r==="symbol")return this.getSymbol(e);let n=this.getPromiseState(e);if(n.type==="fulfilled"&&!n.notAPromise)return e.dispose(),{type:n.type,value:n.value.consume(this.dump)};if(n.type==="pending")return e.dispose(),{type:n.type};if(n.type==="rejected")return e.dispose(),{type:n.type,error:n.error.consume(this.dump)};let t=this.memory.consumeJSCharPointer(this.ffi.QTS_Dump(this.ctx.value,e.value));try{return JSON.parse(t)}catch{return t}}unwrapResult(e){if(e.error){let r="context"in e.error?e.error.context:this,n=e.error.consume(t=>this.dump(t));if(n&&typeof n=="object"&&typeof n.message=="string"){let{message:t,name:s,stack:l,...c}=n,p=new xe(n,r);typeof s=="string"&&(p.name=n.name),p.message=t;let h=p.stack;throw typeof l=="string"&&(p.stack=`${s}: ${t}
${n.stack}Host: ${h}`),Object.assign(p,c),p}throw new xe(n)}return e.value}[Symbol.for("nodejs.util.inspect.custom")](){return this.alive?`${this.constructor.name} { ctx: ${this.ctx.value} rt: ${this.rt.value} }`:`${this.constructor.name} { disposed }`}getFunction(e){let r=e>>8,n=this.fnMaps.get(r);if(n)return n.get(e)}setFunction(e,r){let n=e>>8,t=this.fnMaps.get(n);return t||(t=new Map,this.fnMaps.set(n,t)),t.set(e,r)}errorToHandle(e){return e instanceof _?e:this.newError(e)}encodeBinaryJSON(e){let r=this.ffi.QTS_bjson_encode(this.ctx.value,e.value);return this.memory.heapValueHandle(r)}decodeBinaryJSON(e){let r=this.ffi.QTS_bjson_decode(this.ctx.value,e.value);return this.memory.heapValueHandle(r)}success(e){return H.success(e)}fail(e){return H.fail(e,r=>this.unwrapResult(r))}};_r=class extends R{constructor(e){super();this.scope=new k;this.contextMap=new Map;this._debugMode=false;this.cToHostCallbacks={shouldInterrupt:r=>{if(r!==this.rt.value)throw new Error("QuickJSContext instance received C -> JS interrupt with mismatched rt");let n=this.interruptHandler;if(!n)throw new Error("QuickJSContext had no interrupt handler");return n(this)?1:0},loadModuleSource:ot(this,function*(r,n,t,s){let l=this.moduleLoader;if(!l)throw new Error("Runtime has no module loader");if(n!==this.rt.value)throw new Error("Runtime pointer mismatch");let c=this.contextMap.get(t)??this.newContext({contextPointer:t});try{let p=yield*r(l(s,c));if(typeof p=="object"&&"error"in p&&p.error)throw this.debugLog("cToHostLoadModule: loader returned error",p.error),p.error;let h=typeof p=="string"?p:"value"in p?p.value:p;return this.memory.newHeapCharPointer(h).value.ptr}catch(p){return this.debugLog("cToHostLoadModule: caught error",p),c.throw(p),0}}),normalizeModule:ot(this,function*(r,n,t,s,l){let c=this.moduleNormalizer;if(!c)throw new Error("Runtime has no module normalizer");if(n!==this.rt.value)throw new Error("Runtime pointer mismatch");let p=this.contextMap.get(t)??this.newContext({contextPointer:t});try{let h=yield*r(c(s,l,p));if(typeof h=="object"&&"error"in h&&h.error)throw this.debugLog("cToHostNormalizeModule: normalizer returned error",h.error),h.error;let w=typeof h=="string"?h:h.value;return p.getMemory(this.rt.value).newHeapCharPointer(w).value.ptr}catch(h){return this.debugLog("normalizeModule: caught error",h),p.throw(h),0}})};e.ownedLifetimes?.forEach(r=>this.scope.manage(r)),this.module=e.module,this.memory=new St(this.module),this.ffi=e.ffi,this.rt=e.rt,this.callbacks=e.callbacks,this.scope.manage(this.rt),this.callbacks.setRuntimeCallbacks(this.rt.value,this.cToHostCallbacks),this.executePendingJobs=this.executePendingJobs.bind(this),ke&&this.setDebugMode(true)}get alive(){return this.scope.alive}dispose(){return this.scope.dispose()}newContext(e={}){let r=hr(e.intrinsics),n=new _(e.contextPointer||this.ffi.QTS_NewContext(this.rt.value,r),void 0,s=>{this.contextMap.delete(s),this.callbacks.deleteContext(s),this.ffi.QTS_FreeContext(s)}),t=new br({module:this.module,ctx:n,ffi:this.ffi,rt:this.rt,ownedLifetimes:e.ownedLifetimes,runtime:this,callbacks:this.callbacks});return this.contextMap.set(n.value,t),t}setModuleLoader(e,r){this.moduleLoader=e,this.moduleNormalizer=r,this.ffi.QTS_RuntimeEnableModuleLoader(this.rt.value,this.moduleNormalizer?1:0)}removeModuleLoader(){this.moduleLoader=void 0,this.ffi.QTS_RuntimeDisableModuleLoader(this.rt.value)}hasPendingJob(){return!!this.ffi.QTS_IsJobPending(this.rt.value)}setInterruptHandler(e){let r=this.interruptHandler;this.interruptHandler=e,r||this.ffi.QTS_RuntimeEnableInterruptHandler(this.rt.value)}removeInterruptHandler(){this.interruptHandler&&(this.ffi.QTS_RuntimeDisableInterruptHandler(this.rt.value),this.interruptHandler=void 0)}executePendingJobs(e=-1){let r=this.memory.newMutablePointerArray(1),n=this.ffi.QTS_ExecutePendingJob(this.rt.value,e??-1,r.value.ptr),t=r.value.typedArray[0];if(r.dispose(),t===0)return this.ffi.QTS_FreeValuePointerRuntime(this.rt.value,n),H.success(0);let s=this.contextMap.get(t)??this.newContext({contextPointer:t}),l=s.getMemory(this.rt.value).heapValueHandle(n);if(s.typeof(l)==="number"){let c=s.getNumber(l);return l.dispose(),H.success(c)}else{let c=Object.assign(l,{context:s});return H.fail(c,p=>s.unwrapResult(p))}}setMemoryLimit(e){if(e<0&&e!==-1)throw new Error("Cannot set memory limit to negative number. To unset, pass -1");this.ffi.QTS_RuntimeSetMemoryLimit(this.rt.value,e)}computeMemoryUsage(){let e=this.getSystemContext().getMemory(this.rt.value);return e.heapValueHandle(this.ffi.QTS_RuntimeComputeMemoryUsage(this.rt.value,e.ctx.value))}dumpMemoryUsage(){return this.memory.consumeHeapCharPointer(this.ffi.QTS_RuntimeDumpMemoryUsage(this.rt.value))}setMaxStackSize(e){if(e<0)throw new Error("Cannot set memory limit to negative number. To unset, pass 0.");this.ffi.QTS_RuntimeSetMaxStackSize(this.rt.value,e)}assertOwned(e){if(e.owner&&e.owner.rt!==this.rt)throw new at(`Handle is not owned by this runtime: ${e.owner.rt.value} != ${this.rt.value}`)}setDebugMode(e){this._debugMode=e,this.ffi.DEBUG&&this.rt.alive&&this.ffi.QTS_SetDebugLogEnabled(this.rt.value,e?1:0)}isDebugMode(){return this._debugMode}debugLog(...e){this._debugMode&&console.error("quickjs-emscripten:",...e)}[Symbol.for("nodejs.util.inspect.custom")](){return this.alive?`${this.constructor.name} { rt: ${this.rt.value} }`:`${this.constructor.name} { disposed }`}getSystemContext(){return this.context||(this.context=this.scope.manage(this.newContext())),this.context}};vr=class{constructor(e){this.callFunction=e.callFunction,this.shouldInterrupt=e.shouldInterrupt,this.loadModuleSource=e.loadModuleSource,this.normalizeModule=e.normalizeModule}};Me=class{constructor(e){this.contextCallbacks=new Map;this.runtimeCallbacks=new Map;this.suspendedCount=0;this.cToHostCallbacks=new vr({callFunction:(r,n,t,s,l,c)=>this.handleAsyncify(r,()=>{try{let p=this.contextCallbacks.get(n);if(!p)throw new Error(`QuickJSContext(ctx = ${n}) not found for C function call "${c}"`);return p.callFunction(n,t,s,l,c)}catch(p){return console.error("[C to host error: returning null]",p),0}}),shouldInterrupt:(r,n)=>this.handleAsyncify(r,()=>{try{let t=this.runtimeCallbacks.get(n);if(!t)throw new Error(`QuickJSRuntime(rt = ${n}) not found for C interrupt`);return t.shouldInterrupt(n)}catch(t){return console.error("[C to host interrupt: returning error]",t),1}}),loadModuleSource:(r,n,t,s)=>this.handleAsyncify(r,()=>{try{let l=this.runtimeCallbacks.get(n);if(!l)throw new Error(`QuickJSRuntime(rt = ${n}) not found for C module loader`);let c=l.loadModuleSource;if(!c)throw new Error(`QuickJSRuntime(rt = ${n}) does not support module loading`);return c(n,t,s)}catch(l){return console.error("[C to host module loader error: returning null]",l),0}}),normalizeModule:(r,n,t,s,l)=>this.handleAsyncify(r,()=>{try{let c=this.runtimeCallbacks.get(n);if(!c)throw new Error(`QuickJSRuntime(rt = ${n}) not found for C module loader`);let p=c.normalizeModule;if(!p)throw new Error(`QuickJSRuntime(rt = ${n}) does not support module loading`);return p(n,t,s,l)}catch(c){return console.error("[C to host module loader error: returning null]",c),0}})});this.module=e,this.module.callbacks=this.cToHostCallbacks}setRuntimeCallbacks(e,r){this.runtimeCallbacks.set(e,r)}deleteRuntime(e){this.runtimeCallbacks.delete(e)}setContextCallbacks(e,r){this.contextCallbacks.set(e,r)}deleteContext(e){this.contextCallbacks.delete(e)}handleAsyncify(e,r){if(e)return e.handleSleep(t=>{try{let s=r();if(!(s instanceof Promise)){W("asyncify.handleSleep: not suspending:",s),t(s);return}if(this.suspended)throw new ut(`Already suspended at: ${this.suspended.stack}
Attempted to suspend at:`);this.suspended=new ct(`(${this.suspendedCount++})`),W("asyncify.handleSleep: suspending:",this.suspended),s.then(l=>{this.suspended=void 0,W("asyncify.handleSleep: resolved:",l),t(l)},l=>{W("asyncify.handleSleep: rejected:",l),console.error("QuickJS: cannot handle error in suspended function",l),this.suspended=void 0})}catch(s){throw W("asyncify.handleSleep: error:",s),this.suspended=void 0,s}});let n=r();if(n instanceof Promise)throw new Error("Promise return value not supported in non-asyncify context.");return n}};wt=class{constructor(e,r){this.module=e,this.ffi=r,this.callbacks=new Me(e)}newRuntime(e={}){let r=new _(this.ffi.QTS_NewRuntime(),void 0,t=>{this.callbacks.deleteRuntime(t),this.ffi.QTS_FreeRuntime(t)}),n=new _r({module:this.module,callbacks:this.callbacks,ffi:this.ffi,rt:r});return Re(n,e),e.moduleLoader&&n.setModuleLoader(e.moduleLoader),n}newContext(e={}){let r=this.newRuntime(),n=r.newContext({...e,ownedLifetimes:Sr(r,e.ownedLifetimes)});return r.context=n,n}evalCode(e,r={}){return k.withScope(n=>{let t=n.manage(this.newContext());Oe(t.runtime,r);let s=t.evalCode(e,"eval.js");if(r.memoryLimitBytes!==void 0&&t.runtime.setMemoryLimit(-1),s.error)throw t.dump(n.manage(s.error));return t.dump(n.manage(s.value))})}getWasmMemory(){let e=this.module.quickjsEmscriptenInit?.(()=>{})?.getWasmMemory?.();if(!e)throw new Error("Variant does not support getting WebAssembly.Memory");return e}getFFI(){return this.ffi}}});var bt={};_e(bt,{QuickJSModuleCallbacks:()=>Me,QuickJSWASMModule:()=>wt,applyBaseRuntimeOptions:()=>Re,applyModuleEvalRuntimeOptions:()=>Oe});var _t=V(()=>{"use strict";yt()});var Tt={};_e(Tt,{QuickJSFFI:()=>Tr});var Tr;var xt=V(()=>{"use strict";Tr=class{constructor(e){this.module=e;this.DEBUG=false;this.QTS_Throw=this.module.cwrap("QTS_Throw","number",["number","number"]);this.QTS_NewError=this.module.cwrap("QTS_NewError","number",["number"]);this.QTS_RuntimeSetMemoryLimit=this.module.cwrap("QTS_RuntimeSetMemoryLimit",null,["number","number"]);this.QTS_RuntimeComputeMemoryUsage=this.module.cwrap("QTS_RuntimeComputeMemoryUsage","number",["number","number"]);this.QTS_RuntimeDumpMemoryUsage=this.module.cwrap("QTS_RuntimeDumpMemoryUsage","number",["number"]);this.QTS_RecoverableLeakCheck=this.module.cwrap("QTS_RecoverableLeakCheck","number",[]);this.QTS_BuildIsSanitizeLeak=this.module.cwrap("QTS_BuildIsSanitizeLeak","number",[]);this.QTS_RuntimeSetMaxStackSize=this.module.cwrap("QTS_RuntimeSetMaxStackSize",null,["number","number"]);this.QTS_GetUndefined=this.module.cwrap("QTS_GetUndefined","number",[]);this.QTS_GetNull=this.module.cwrap("QTS_GetNull","number",[]);this.QTS_GetFalse=this.module.cwrap("QTS_GetFalse","number",[]);this.QTS_GetTrue=this.module.cwrap("QTS_GetTrue","number",[]);this.QTS_NewRuntime=this.module.cwrap("QTS_NewRuntime","number",[]);this.QTS_FreeRuntime=this.module.cwrap("QTS_FreeRuntime",null,["number"]);this.QTS_NewContext=this.module.cwrap("QTS_NewContext","number",["number","number"]);this.QTS_FreeContext=this.module.cwrap("QTS_FreeContext",null,["number"]);this.QTS_FreeValuePointer=this.module.cwrap("QTS_FreeValuePointer",null,["number","number"]);this.QTS_FreeValuePointerRuntime=this.module.cwrap("QTS_FreeValuePointerRuntime",null,["number","number"]);this.QTS_FreeVoidPointer=this.module.cwrap("QTS_FreeVoidPointer",null,["number","number"]);this.QTS_FreeCString=this.module.cwrap("QTS_FreeCString",null,["number","number"]);this.QTS_DupValuePointer=this.module.cwrap("QTS_DupValuePointer","number",["number","number"]);this.QTS_NewObject=this.module.cwrap("QTS_NewObject","number",["number"]);this.QTS_NewObjectProto=this.module.cwrap("QTS_NewObjectProto","number",["number","number"]);this.QTS_NewArray=this.module.cwrap("QTS_NewArray","number",["number"]);this.QTS_NewArrayBuffer=this.module.cwrap("QTS_NewArrayBuffer","number",["number","number","number"]);this.QTS_NewFloat64=this.module.cwrap("QTS_NewFloat64","number",["number","number"]);this.QTS_GetFloat64=this.module.cwrap("QTS_GetFloat64","number",["number","number"]);this.QTS_NewString=this.module.cwrap("QTS_NewString","number",["number","number"]);this.QTS_GetString=this.module.cwrap("QTS_GetString","number",["number","number"]);this.QTS_GetArrayBuffer=this.module.cwrap("QTS_GetArrayBuffer","number",["number","number"]);this.QTS_GetArrayBufferLength=this.module.cwrap("QTS_GetArrayBufferLength","number",["number","number"]);this.QTS_NewSymbol=this.module.cwrap("QTS_NewSymbol","number",["number","number","number"]);this.QTS_GetSymbolDescriptionOrKey=this.module.cwrap("QTS_GetSymbolDescriptionOrKey","number",["number","number"]);this.QTS_IsGlobalSymbol=this.module.cwrap("QTS_IsGlobalSymbol","number",["number","number"]);this.QTS_IsJobPending=this.module.cwrap("QTS_IsJobPending","number",["number"]);this.QTS_ExecutePendingJob=this.module.cwrap("QTS_ExecutePendingJob","number",["number","number","number"]);this.QTS_GetProp=this.module.cwrap("QTS_GetProp","number",["number","number","number"]);this.QTS_GetPropNumber=this.module.cwrap("QTS_GetPropNumber","number",["number","number","number"]);this.QTS_SetProp=this.module.cwrap("QTS_SetProp",null,["number","number","number","number"]);this.QTS_DefineProp=this.module.cwrap("QTS_DefineProp",null,["number","number","number","number","number","number","boolean","boolean","boolean"]);this.QTS_GetOwnPropertyNames=this.module.cwrap("QTS_GetOwnPropertyNames","number",["number","number","number","number","number"]);this.QTS_Call=this.module.cwrap("QTS_Call","number",["number","number","number","number","number"]);this.QTS_ResolveException=this.module.cwrap("QTS_ResolveException","number",["number","number"]);this.QTS_Dump=this.module.cwrap("QTS_Dump","number",["number","number"]);this.QTS_Eval=this.module.cwrap("QTS_Eval","number",["number","number","number","string","number","number"]);this.QTS_GetModuleNamespace=this.module.cwrap("QTS_GetModuleNamespace","number",["number","number"]);this.QTS_Typeof=this.module.cwrap("QTS_Typeof","number",["number","number"]);this.QTS_GetLength=this.module.cwrap("QTS_GetLength","number",["number","number","number"]);this.QTS_IsEqual=this.module.cwrap("QTS_IsEqual","number",["number","number","number","number"]);this.QTS_GetGlobalObject=this.module.cwrap("QTS_GetGlobalObject","number",["number"]);this.QTS_NewPromiseCapability=this.module.cwrap("QTS_NewPromiseCapability","number",["number","number"]);this.QTS_PromiseState=this.module.cwrap("QTS_PromiseState","number",["number","number"]);this.QTS_PromiseResult=this.module.cwrap("QTS_PromiseResult","number",["number","number"]);this.QTS_TestStringArg=this.module.cwrap("QTS_TestStringArg",null,["string"]);this.QTS_GetDebugLogEnabled=this.module.cwrap("QTS_GetDebugLogEnabled","number",["number"]);this.QTS_SetDebugLogEnabled=this.module.cwrap("QTS_SetDebugLogEnabled",null,["number","number"]);this.QTS_BuildIsDebug=this.module.cwrap("QTS_BuildIsDebug","number",[]);this.QTS_BuildIsAsyncify=this.module.cwrap("QTS_BuildIsAsyncify","number",[]);this.QTS_NewFunction=this.module.cwrap("QTS_NewFunction","number",["number","number","string"]);this.QTS_ArgvGetJSValueConstPointer=this.module.cwrap("QTS_ArgvGetJSValueConstPointer","number",["number","number"]);this.QTS_RuntimeEnableInterruptHandler=this.module.cwrap("QTS_RuntimeEnableInterruptHandler",null,["number"]);this.QTS_RuntimeDisableInterruptHandler=this.module.cwrap("QTS_RuntimeDisableInterruptHandler",null,["number"]);this.QTS_RuntimeEnableModuleLoader=this.module.cwrap("QTS_RuntimeEnableModuleLoader",null,["number","number"]);this.QTS_RuntimeDisableModuleLoader=this.module.cwrap("QTS_RuntimeDisableModuleLoader",null,["number"]);this.QTS_bjson_encode=this.module.cwrap("QTS_bjson_encode","number",["number","number"]);this.QTS_bjson_decode=this.module.cwrap("QTS_bjson_decode","number",["number","number"])}}});var Qt={};_e(Qt,{default:()=>Qr});var xr,Qr;var Pt=V(()=>{"use strict";xr=(()=>{var e=__mavis_tuiPackageEntryUrl;return(async function(r={}){var n;var t=r,s,l,c=new Promise((o,i)=>{s=o;l=i}),p="object"==typeof window,h="function"==typeof importScripts,w="object"==typeof process&&"object"==typeof process.versions&&"string"==typeof process.versions.node;if(w){const{createRequire:o}=await import("module");var v=o(__mavis_tuiPackageEntryUrl)}function S(o){o={log:o||function(){}};for(const i of S.Ia)i(o);return t.quickJSEmscriptenExtensions=o}S.Ia=[];t.quickjsEmscriptenInit=S;S.Ia.push(o=>{o.getWasmMemory=function(){return O}});var A=Object.assign({},t),ue="./this.program",$=(o,i)=>{throw i},P="",ce,q;if(w){var De=v("fs"),He=v("path");P=v("url").fileURLToPath(new URL("./",__mavis_tuiPackageEntryUrl));q=o=>{o=Z(o)?new URL(o):He.normalize(o);return De.readFileSync(o)};ce=o=>{o=Z(o)?new URL(o):He.normalize(o);return new Promise((i,a)=>{De.readFile(o,void 0,(u,m)=>{u?a(u):i(m.buffer)})})};!t.thisProgram&&1<process.argv.length&&(ue=process.argv[1].replace(/\\/g,"/"));process.argv.slice(2);$=(o,i)=>{process.exitCode=o;throw i}}else if(p||h)h?P=self.location.href:"undefined"!=typeof document&&document.currentScript&&(P=document.currentScript.src),e&&(P=e),P.startsWith("blob:")?P="":P=P.substr(0,P.replace(/[?#].*/,"").lastIndexOf("/")+1),h&&(q=o=>{var i=new XMLHttpRequest;i.open("GET",o,false);i.responseType="arraybuffer";i.send(null);return new Uint8Array(i.response)}),ce=o=>Z(o)?new Promise((i,a)=>{var u=new XMLHttpRequest;u.open("GET",o,true);u.responseType="arraybuffer";u.onload=()=>{200==u.status||0==u.status&&u.response?i(u.response):a(u.status)};u.onerror=a;u.send(null)}):__bunnyDeskLocalOnly(o,{credentials:"same-origin"}).then(i=>i.ok?i.arrayBuffer():Promise.reject(Error(i.status+" : "+i.url)));var Wt=t.print||console.error.bind(console),J=t.printErr||console.error.bind(console);Object.assign(t,A);A=null;t.thisProgram&&(ue=t.thisProgram);var z=t.wasmBinary,O,Y=false,K,X,T,x,I;function Be(){var o=O.buffer;t.HEAP8=X=new Int8Array(o);t.HEAP16=new Int16Array(o);t.HEAPU8=T=new Uint8Array(o);t.HEAPU16=new Uint16Array(o);t.HEAP32=x=new Int32Array(o);t.HEAPU32=I=new Uint32Array(o);t.HEAPF32=new Float32Array(o);t.HEAPF64=new Float64Array(o)}t.wasmMemory?O=t.wasmMemory:O=new WebAssembly.Memory({initial:(t.INITIAL_MEMORY||16777216)/65536,maximum:32768});Be();var Ge=[],je=[],Ve=[];function $t(){var o=t.preRun.shift();Ge.unshift(o)}var C=0,pe=null,G=null;function de(o){t.onAbort?.(o);o="Aborted("+o+")";J(o);Y=true;K=1;o=new WebAssembly.RuntimeError(o+". Build with -sASSERTIONS for more info.");l(o);throw o}var Ue=o=>o.startsWith("data:application/octet-stream;base64,"),Z=o=>o.startsWith("file://"),me;function We(o){if(o==me&&z)return new Uint8Array(z);if(q)return q(o);throw"both async and sync fetching of the wasm failed"}function qt(o){return z?Promise.resolve().then(()=>We(o)):ce(o).then(i=>new Uint8Array(i),()=>We(o))}function $e(o,i,a){return qt(o).then(u=>WebAssembly.instantiate(u,i)).then(a,u=>{J(`failed to asynchronously prepare wasm: ${u}`);de(u)})}function zt(o,i){var a=me;return z||"function"!=typeof WebAssembly.instantiateStreaming||Ue(a)||Z(a)||w||"function"!=typeof __bunnyDeskLocalOnly?$e(a,o,i):__bunnyDeskLocalOnly(a,{credentials:"same-origin"}).then(u=>WebAssembly.instantiateStreaming(u,o).then(i,function(m){J(`wasm streaming compile failed: ${m}`);J("falling back to ArrayBuffer instantiation");return $e(a,o,i)}))}function he(o){this.name="ExitStatus";this.message=`Program terminated with exit(${o})`;this.status=o}var fe=o=>{for(;0<o.length;)o.shift()(t)},ge=t.noExitRuntime||true,qe="undefined"!=typeof TextDecoder?new TextDecoder:void 0,E=(o,i,a)=>{var u=i+a;for(a=i;o[a]&&!(a>=u);)++a;if(16<a-i&&o.buffer&&qe)return qe.decode(o.subarray(i,a));for(u="";i<a;){var m=o[i++];if(m&128){var f=o[i++]&63;if(192==(m&224))u+=String.fromCharCode((m&31)<<6|f);else{var g=o[i++]&63;m=224==(m&240)?(m&15)<<12|f<<6|g:(m&7)<<18|f<<12|g<<6|o[i++]&63;65536>m?u+=String.fromCharCode(m):(m-=65536,u+=String.fromCharCode(55296|m>>10,56320|m&1023))}}else u+=String.fromCharCode(m)}return u},Yt=[0,31,60,91,121,152,182,213,244,274,305,335],Kt=[0,31,59,90,120,151,181,212,243,273,304,334],j={},Se=0,ze=o=>{K=o;ge||0<Se||(t.onExit?.(o),Y=true);$(o,new he(o))},Xt=o=>{if(!Y)try{if(o(),!(ge||0<Se))try{K=o=K,ze(o)}catch(i){i instanceof he||"unwind"==i||$(1,i)}}catch(i){i instanceof he||"unwind"==i||$(1,i)}},Ye;Ye=()=>performance.now();var D=(o,i,a)=>{var u=T;if(!(0<a))return 0;var m=i;a=i+a-1;for(var f=0;f<o.length;++f){var g=o.charCodeAt(f);if(55296<=g&&57343>=g){var y=o.charCodeAt(++f);g=65536+((g&1023)<<10)|y&1023}if(127>=g){if(i>=a)break;u[i++]=g}else{if(2047>=g){if(i+1>=a)break;u[i++]=192|g>>6}else{if(65535>=g){if(i+2>=a)break;u[i++]=224|g>>12}else{if(i+3>=a)break;u[i++]=240|g>>18;u[i++]=128|g>>12&63}u[i++]=128|g>>6&63}u[i++]=128|g&63}}u[i]=0;return i-m},we={},Ke=()=>{if(!ye){var o={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:("object"==typeof navigator&&navigator.languages&&navigator.languages[0]||"C").replace("-","_")+".UTF-8",_:ue||"./this.program"},i;for(i in we)void 0===we[i]?delete o[i]:o[i]=we[i];var a=[];for(i in o)a.push(`${i}=${o[i]}`);ye=a}return ye},ye,Zt=[null,[],[]],Xe=o=>{for(var i=0,a=0;a<o.length;++a){var u=o.charCodeAt(a);127>=u?i++:2047>=u?i+=2:55296<=u&&57343>=u?(i+=4,++a):i+=3}return i},er=(o,i,a,u)=>{var m={string:b=>{var Q=0;if(null!==b&&void 0!==b&&0!==b){Q=Xe(b)+1;var nt=be(Q);D(b,nt,Q);Q=nt}return Q},array:b=>{var Q=be(b.length);X.set(b,Q);return Q}};o=t["_"+o];var f=[],g=0;if(u)for(var y=0;y<u.length;y++){var M=m[a[y]];M?(0===g&&(g=tt()),f[y]=M(u[y])):f[y]=u[y]}a=o(...f);return a=(function(b){0!==g&&et(g);return"string"===i?b?E(T,b):"":"boolean"===i?!!b:b})(a)},tr={b:(o,i,a,u)=>{de(`Assertion failed: ${o?E(T,o):""}, at: `+[i?i?E(T,i):"":"unknown filename",a,u?u?E(T,u):"":"unknown function"])},q:()=>{de("")},n:()=>{ge=false;Se=0},j:function(o,i,a){o=new Date(1e3*(i+2097152>>>0<4194305-!!o?(o>>>0)+4294967296*i:NaN));x[a>>2]=o.getSeconds();x[a+4>>2]=o.getMinutes();x[a+8>>2]=o.getHours();x[a+12>>2]=o.getDate();x[a+16>>2]=o.getMonth();x[a+20>>2]=o.getFullYear()-1900;x[a+24>>2]=o.getDay();i=o.getFullYear();x[a+28>>2]=(0!==i%4||0===i%100&&0!==i%400?Kt:Yt)[o.getMonth()]+o.getDate()-1|0;x[a+36>>2]=-(60*o.getTimezoneOffset());i=new Date(o.getFullYear(),6,1).getTimezoneOffset();var u=new Date(o.getFullYear(),0,1).getTimezoneOffset();x[a+32>>2]=(i!=u&&o.getTimezoneOffset()==Math.min(u,i))|0},l:(o,i)=>{j[o]&&(clearTimeout(j[o].id),delete j[o]);if(!i)return 0;var a=setTimeout(()=>{delete j[o];Xt(()=>Ze(o,Ye()))},i);j[o]={id:a,Na:i};return 0},o:(o,i,a,u)=>{var m=new Date().getFullYear(),f=new Date(m,0,1).getTimezoneOffset();m=new Date(m,6,1).getTimezoneOffset();I[o>>2]=60*Math.max(f,m);x[i>>2]=Number(f!=m);i=g=>{var y=Math.abs(g);return`UTC${0<=g?"-":"+"}${String(Math.floor(y/60)).padStart(2,"0")}${String(y%60).padStart(2,"0")}`};o=i(f);i=i(m);m<f?(D(o,a,17),D(i,u,17)):(D(o,u,17),D(i,a,17))},p:()=>Date.now(),m:o=>{var i=T.length;o>>>=0;if(2147483648<o)return false;for(var a=1;4>=a;a*=2){var u=i*(1+.2/a);u=Math.min(u,o+100663296);e:{u=(Math.min(2147483648,65536*Math.ceil(Math.max(o,u)/65536))-O.buffer.byteLength+65535)/65536;try{O.grow(u);Be();var m=1;break e}catch(f){}m=void 0}if(m)return true}return false},f:(o,i)=>{var a=0;Ke().forEach((u,m)=>{var f=i+a;m=I[o+4*m>>2]=f;for(f=0;f<u.length;++f)X[m++]=u.charCodeAt(f);X[m]=0;a+=u.length+1});return 0},g:(o,i)=>{var a=Ke();I[o>>2]=a.length;var u=0;a.forEach(m=>u+=m.length+1);I[i>>2]=u;return 0},e:()=>52,k:function(){return 70},d:(o,i,a,u)=>{for(var m=0,f=0;f<a;f++){var g=I[i>>2],y=I[i+4>>2];i+=8;for(var M=0;M<y;M++){var b=T[g+M],Q=Zt[o];0===b||10===b?((1===o?Wt:J)(E(Q,0)),Q.length=0):Q.push(b)}m+=y}I[u>>2]=m;return 0},a:O,c:ze,s:function(o,i,a,u,m){return t.callbacks.callFunction(void 0,o,i,a,u,m)},r:function(o){return t.callbacks.shouldInterrupt(void 0,o)},i:function(o,i,a){a=a?E(T,a):"";return t.callbacks.loadModuleSource(void 0,o,i,a)},h:function(o,i,a,u){a=a?E(T,a):"";u=u?E(T,u):"";return t.callbacks.normalizeModule(void 0,o,i,a,u)}},d=(function(){function o(a){d=a.exports;je.unshift(d.t);C--;t.monitorRunDependencies?.(C);0==C&&(null!==pe&&(clearInterval(pe),pe=null),G&&(a=G,G=null,a()));return d}var i={a:tr};C++;t.monitorRunDependencies?.(C);if(t.instantiateWasm)try{return t.instantiateWasm(i,o)}catch(a){J(`Module.instantiateWasm callback failed with error: ${a}`),l(a)}me||=t.locateFile?Ue("emscripten-module.wasm")?"emscripten-module.wasm":t.locateFile?t.locateFile("emscripten-module.wasm",P):P+"emscripten-module.wasm":new URL("emscripten-module.wasm",__mavis_tuiPackageEntryUrl).href;zt(i,function(a){o(a.instance)}).catch(l);return{}})();t._malloc=o=>(t._malloc=d.u)(o);t._QTS_Throw=(o,i)=>(t._QTS_Throw=d.v)(o,i);t._QTS_NewError=o=>(t._QTS_NewError=d.w)(o);t._QTS_RuntimeSetMemoryLimit=(o,i)=>(t._QTS_RuntimeSetMemoryLimit=d.x)(o,i);t._QTS_RuntimeComputeMemoryUsage=(o,i)=>(t._QTS_RuntimeComputeMemoryUsage=d.y)(o,i);t._QTS_RuntimeDumpMemoryUsage=o=>(t._QTS_RuntimeDumpMemoryUsage=d.z)(o);t._QTS_RecoverableLeakCheck=()=>(t._QTS_RecoverableLeakCheck=d.A)();t._QTS_BuildIsSanitizeLeak=()=>(t._QTS_BuildIsSanitizeLeak=d.B)();t._QTS_RuntimeSetMaxStackSize=(o,i)=>(t._QTS_RuntimeSetMaxStackSize=d.C)(o,i);t._QTS_GetUndefined=()=>(t._QTS_GetUndefined=d.D)();t._QTS_GetNull=()=>(t._QTS_GetNull=d.E)();t._QTS_GetFalse=()=>(t._QTS_GetFalse=d.F)();t._QTS_GetTrue=()=>(t._QTS_GetTrue=d.G)();t._QTS_NewRuntime=()=>(t._QTS_NewRuntime=d.H)();t._QTS_FreeRuntime=o=>(t._QTS_FreeRuntime=d.I)(o);t._free=o=>(t._free=d.J)(o);t._QTS_NewContext=(o,i)=>(t._QTS_NewContext=d.K)(o,i);t._QTS_FreeContext=o=>(t._QTS_FreeContext=d.L)(o);t._QTS_FreeValuePointer=(o,i)=>(t._QTS_FreeValuePointer=d.M)(o,i);t._QTS_FreeValuePointerRuntime=(o,i)=>(t._QTS_FreeValuePointerRuntime=d.N)(o,i);t._QTS_FreeVoidPointer=(o,i)=>(t._QTS_FreeVoidPointer=d.O)(o,i);t._QTS_FreeCString=(o,i)=>(t._QTS_FreeCString=d.P)(o,i);t._QTS_DupValuePointer=(o,i)=>(t._QTS_DupValuePointer=d.Q)(o,i);t._QTS_NewObject=o=>(t._QTS_NewObject=d.R)(o);t._QTS_NewObjectProto=(o,i)=>(t._QTS_NewObjectProto=d.S)(o,i);t._QTS_NewArray=o=>(t._QTS_NewArray=d.T)(o);t._QTS_NewArrayBuffer=(o,i,a)=>(t._QTS_NewArrayBuffer=d.U)(o,i,a);t._QTS_NewFloat64=(o,i)=>(t._QTS_NewFloat64=d.V)(o,i);t._QTS_GetFloat64=(o,i)=>(t._QTS_GetFloat64=d.W)(o,i);t._QTS_NewString=(o,i)=>(t._QTS_NewString=d.X)(o,i);t._QTS_GetString=(o,i)=>(t._QTS_GetString=d.Y)(o,i);t._QTS_GetArrayBuffer=(o,i)=>(t._QTS_GetArrayBuffer=d.Z)(o,i);t._QTS_GetArrayBufferLength=(o,i)=>(t._QTS_GetArrayBufferLength=d._)(o,i);t._QTS_NewSymbol=(o,i,a)=>(t._QTS_NewSymbol=d.$)(o,i,a);t._QTS_GetSymbolDescriptionOrKey=(o,i)=>(t._QTS_GetSymbolDescriptionOrKey=d.aa)(o,i);t._QTS_IsGlobalSymbol=(o,i)=>(t._QTS_IsGlobalSymbol=d.ba)(o,i);t._QTS_IsJobPending=o=>(t._QTS_IsJobPending=d.ca)(o);t._QTS_ExecutePendingJob=(o,i,a)=>(t._QTS_ExecutePendingJob=d.da)(o,i,a);t._QTS_GetProp=(o,i,a)=>(t._QTS_GetProp=d.ea)(o,i,a);t._QTS_GetPropNumber=(o,i,a)=>(t._QTS_GetPropNumber=d.fa)(o,i,a);t._QTS_SetProp=(o,i,a,u)=>(t._QTS_SetProp=d.ga)(o,i,a,u);t._QTS_DefineProp=(o,i,a,u,m,f,g,y,M)=>(t._QTS_DefineProp=d.ha)(o,i,a,u,m,f,g,y,M);t._QTS_GetOwnPropertyNames=(o,i,a,u,m)=>(t._QTS_GetOwnPropertyNames=d.ia)(o,i,a,u,m);t._QTS_Call=(o,i,a,u,m)=>(t._QTS_Call=d.ja)(o,i,a,u,m);t._QTS_ResolveException=(o,i)=>(t._QTS_ResolveException=d.ka)(o,i);t._QTS_Dump=(o,i)=>(t._QTS_Dump=d.la)(o,i);t._QTS_Eval=(o,i,a,u,m,f)=>(t._QTS_Eval=d.ma)(o,i,a,u,m,f);t._QTS_GetModuleNamespace=(o,i)=>(t._QTS_GetModuleNamespace=d.na)(o,i);t._QTS_Typeof=(o,i)=>(t._QTS_Typeof=d.oa)(o,i);t._QTS_GetLength=(o,i,a)=>(t._QTS_GetLength=d.pa)(o,i,a);t._QTS_IsEqual=(o,i,a,u)=>(t._QTS_IsEqual=d.qa)(o,i,a,u);t._QTS_GetGlobalObject=o=>(t._QTS_GetGlobalObject=d.ra)(o);t._QTS_NewPromiseCapability=(o,i)=>(t._QTS_NewPromiseCapability=d.sa)(o,i);t._QTS_PromiseState=(o,i)=>(t._QTS_PromiseState=d.ta)(o,i);t._QTS_PromiseResult=(o,i)=>(t._QTS_PromiseResult=d.ua)(o,i);t._QTS_TestStringArg=o=>(t._QTS_TestStringArg=d.va)(o);t._QTS_GetDebugLogEnabled=o=>(t._QTS_GetDebugLogEnabled=d.wa)(o);t._QTS_SetDebugLogEnabled=(o,i)=>(t._QTS_SetDebugLogEnabled=d.xa)(o,i);t._QTS_BuildIsDebug=()=>(t._QTS_BuildIsDebug=d.ya)();t._QTS_BuildIsAsyncify=()=>(t._QTS_BuildIsAsyncify=d.za)();t._QTS_NewFunction=(o,i,a)=>(t._QTS_NewFunction=d.Aa)(o,i,a);t._QTS_ArgvGetJSValueConstPointer=(o,i)=>(t._QTS_ArgvGetJSValueConstPointer=d.Ba)(o,i);t._QTS_RuntimeEnableInterruptHandler=o=>(t._QTS_RuntimeEnableInterruptHandler=d.Ca)(o);t._QTS_RuntimeDisableInterruptHandler=o=>(t._QTS_RuntimeDisableInterruptHandler=d.Da)(o);t._QTS_RuntimeEnableModuleLoader=(o,i)=>(t._QTS_RuntimeEnableModuleLoader=d.Ea)(o,i);t._QTS_RuntimeDisableModuleLoader=o=>(t._QTS_RuntimeDisableModuleLoader=d.Fa)(o);t._QTS_bjson_encode=(o,i)=>(t._QTS_bjson_encode=d.Ga)(o,i);t._QTS_bjson_decode=(o,i)=>(t._QTS_bjson_decode=d.Ha)(o,i);var Ze=(o,i)=>(Ze=d.Ja)(o,i),et=o=>(et=d.Ka)(o),be=o=>(be=d.La)(o),tt=()=>(tt=d.Ma)();t.cwrap=(o,i,a,u)=>{var m=!a||a.every(f=>"number"===f||"boolean"===f);return"string"!==i&&m&&!u?t["_"+o]:(...f)=>er(o,i,a,f)};t.UTF8ToString=(o,i)=>o?E(T,o,i):"";t.stringToUTF8=(o,i,a)=>D(o,i,a);t.lengthBytesUTF8=Xe;var ee;G=function o(){ee||rt();ee||(G=o)};function rt(){function o(){if(!ee&&(ee=true,t.calledRun=true,!Y)){fe(je);s(t);t.onRuntimeInitialized?.();if(t.postRun)for("function"==typeof t.postRun&&(t.postRun=[t.postRun]);t.postRun.length;){var i=t.postRun.shift();Ve.unshift(i)}fe(Ve)}}if(!(0<C)){if(t.preRun)for("function"==typeof t.preRun&&(t.preRun=[t.preRun]);t.preRun.length;)$t();fe(Ge);0<C||(t.setStatus?(t.setStatus("Running..."),setTimeout(function(){setTimeout(function(){t.setStatus("")},1);o()},1)):o())}}if(t.preInit)for("function"==typeof t.preInit&&(t.preInit=[t.preInit]);0<t.preInit.length;)t.preInit.pop()();rt();n=c;return n})})();Qr=xr});import{parentPort as Vt}from"node:worker_threads";function te(e){(async()=>{try{await e}catch{}})()}ne();async function vt(e){let r=Ce(await e),[n,t,{QuickJSWASMModule:s}]=await Promise.all([r.importModuleLoader().then(Ce),r.importFFI(),Promise.resolve().then(()=>(_t(),bt)).then(Ce)]),l=await n();l.type="sync";let c=new t(l);return new s(l,c)}function Ce(e){return e&&"default"in e&&e.default?e.default&&"default"in e.default&&e.default.default?e.default.default:e.default:e}var Pr={type:"sync",importFFI:()=>Promise.resolve().then(()=>(xt(),Tt)).then(e=>e.QuickJSFFI),importModuleLoader:()=>Promise.resolve().then(()=>(Pt(),Qt)).then(e=>e.default)};var Le=Pr;async function kt(e=Le){return vt(e)}var kr;var Fe;async function Et(){return Fe??(Fe=kt().then(e=>(kr=e,e))),await Fe}var At=String.raw`
(() => {
  const opHost = globalThis.__programOp;
  const logHost = globalThis.__programConsole;
  delete globalThis.__programOp;
  delete globalThis.__programConsole;
  const stringify = JSON.stringify;

  const format = (value) => {
    if (typeof value === 'string') return value;
    if (value instanceof Error) return value.name + ': ' + value.message;
    try {
      const json = stringify(value);
      if (json !== undefined) return json;
    } catch {}
    try { return String(value); } catch { return '[unprintable]'; }
  };
  const log = (...args) => { logHost(args.map(format).join(' ')); };
  globalThis.console = Object.freeze({ log, info: log, warn: log, error: log, debug: log });

  // setTimeout, clearTimeout and sleep come from the guest timer setup
  // (guest/timers.ts GUEST_TIMERS_SETUP), installed before this script.
  const noInterval = (name) => function () {
    throw new ReferenceError(name + ' is not available in a Browser program. Loop with await sleep(ms), or better wait for what you expect with locator.waitFor() or page.waitFor().');
  };
  globalThis.setInterval = noInterval('setInterval');
  globalThis.clearInterval = noInterval('clearInterval');
  delete globalThis.process;
  delete globalThis.require;
  delete globalThis.fetch;
  // Models call other tools from inside a program (seen in evaluation); say why that cannot work.
  Object.defineProperty(globalThis, 'tools', {
    configurable: false,
    get() {
      throw new ReferenceError('tools is not available inside a Browser program: a program cannot call other tools. Return the data the next step needs from the program, then call the tool from run_code.');
    },
  });

  const describeCandidates = (label, list) => Array.isArray(list) && list.length > 0
    ? ' ' + label + ': ' + list.map((c, i) => '[' + i + '] ' + (c.role || c.tag) + ' ' + stringify(c.name || c.text) + (c.selector ? ' selector ' + stringify(c.selector) : '') + (c.frame ? ' inside iframe ' + stringify(c.frame) : '') + (c.context ? ' in ' + stringify(c.context) : '') + (c.visible ? '' : ' (hidden)')).join('; ') + '.'
    : '';
  class BrowserError extends Error {
    constructor(failure) {
      const details = failure.details || {};
      const listed = describeCandidates(failure.code === 'LOCATOR_NOT_FOUND' ? 'Similar elements on the page' : 'Candidates', details.candidates);
      super(failure.message + listed + (failure.recovery ? ' Next: ' + failure.recovery : ''));
      this.name = 'BrowserError';
      this.code = failure.code;
      this.retryable = failure.retryable === true;
      if (failure.recovery) this.recovery = failure.recovery;
      if (failure.details) {
        for (const key of Object.keys(failure.details)) {
          if (key !== 'name' && key !== 'message' && key !== 'code') this[key] = failure.details[key];
        }
      }
    }
  }
  const subclass = (name) => {
    const Sub = class extends BrowserError {
      constructor(failure) { super(failure); this.name = name; }
    };
    Object.defineProperty(Sub, 'name', { value: name });
    return Sub;
  };
  const errors = {
    BrowserError,
    LocatorNotFound: subclass('LocatorNotFound'),
    LocatorAmbiguous: subclass('LocatorAmbiguous'),
    NotActionable: subclass('NotActionable'),
    TimeoutError: subclass('TimeoutError'),
    WriteOutcomeUnknown: subclass('WriteOutcomeUnknown'),
    UnverifiedWriteRetry: subclass('UnverifiedWriteRetry'),
    PageLoading: subclass('PageLoading'),
    JsDialogActive: subclass('JsDialogActive'),
  };
  const ERROR_BY_CODE = {
    LOCATOR_NOT_FOUND: errors.LocatorNotFound,
    LOCATOR_AMBIGUOUS: errors.LocatorAmbiguous,
    NOT_ACTIONABLE: errors.NotActionable,
    TIMEOUT: errors.TimeoutError,
    UNVERIFIED_WRITE_RETRY: errors.UnverifiedWriteRetry,
    PAGE_LOADING: errors.PageLoading,
    BROWSER_JS_DIALOG_ACTIVE: errors.JsDialogActive,
  };
  const toError = (failure) => {
    if (failure.writeOutcomeUnknown === true) return new errors.WriteOutcomeUnknown(failure);
    const Known = ERROR_BY_CODE[failure.code];
    return Known ? new Known(failure) : new BrowserError(failure);
  };

  // Ops that leave the page as it was: list copies stay current across them.
  const READ_ONLY_OPS = { read: 1, readAll: 1, rows: 1, url: 1, title: 1, tabs: 1, observe: 1, screenshot: 1, networkCheckpoint: 1, keep: 1, show: 1 };
  let pageEpoch = 0;
  // Ops reach the page one at a time, in call order, also from Promise.all.
  let tail = Promise.resolve();
  const send = async (op) => {
    const reply = await opHost(stringify(op));
    if (reply && reply.ok === true) return reply;
    throw toError(reply && reply.error ? reply.error : { code: 'BROWSER_OP_FAILED', message: 'BROWSER_OP_FAILED: no result.' });
  };
  const runReply = (op) => {
    if (READ_ONLY_OPS[op.op] !== 1) pageEpoch += 1;
    const run = tail.then(() => send(op));
    tail = run.then(() => undefined, () => undefined);
    return run;
  };
  const runValue = (op) => runReply(op).then((reply) => reply.value);
  // A write that opened a page (a click, mouse.click) answers { popup }: the page to continue in.
  const runWrite = (op) => runReply(op).then((reply) => ({
    ...(reply.value && typeof reply.value === 'object' ? reply.value : {}),
    ...(reply.openedInNewTab === true && typeof reply.tabId === 'number' ? { popup: new Page(reply.tabId) } : {}),
  }));
  // Time passing lets the page change on its own: copies taken before are not reused.
  const timerSleep = globalThis.sleep;
  const timerSetTimeout = globalThis.setTimeout;
  globalThis.sleep = (ms) => {
    pageEpoch += 1;
    return timerSleep(ms).then(() => { pageEpoch += 1; });
  };
  globalThis.setTimeout = function (callback, ms, ...args) {
    if (typeof callback !== 'function') return timerSetTimeout(callback, ms, ...args);
    pageEpoch += 1;
    return timerSetTimeout((...given) => { pageEpoch += 1; return callback(...given); }, ms, ...args);
  };
  const opsIdle = async () => {
    let seen;
    do { seen = tail; await seen; } while (seen !== tail);
  };

  // Page JavaScript: the function's source goes to the page (Playwright: String(fn)), so it
  // sees page globals and its arguments only, never this program's variables.
  const runPageScript = async (op, fn, arg) => {
    if (typeof fn !== 'function' && typeof fn !== 'string') throw new TypeError('Pass a function (or an expression string), for example page.evaluate(() => document.title).');
    const reply = await runReply({ ...op, op: 'evaluate', source: String(fn), ...(arg === undefined ? {} : { arg }) });
    const result = reply.value || {};
    const effects = result.effects;
    if (effects && (effects.writeLike || effects.blockedRequests > 0)) {
      const sent = effects.nonGetRequests > 0 ? effects.nonGetRequests + ' non-GET request(s)' : '';
      const notes = [sent, effects.submits > 0 ? 'a form submit' : '', effects.navigation ? 'a navigation' : '', effects.blockedRequests > 0 ? effects.blockedRequests + ' request(s) to another site blocked' : ''].filter(Boolean).join(', ');
      console.warn('page script: ' + notes + (effects.writeLike ? '. The next write waits until you read the page.' : '.'));
    }
    return result.undefined === true ? undefined : result.value;
  };

  const timeoutOf = (options) => {
    if (options === undefined || options === null || options.timeout === undefined) return {};
    const timeoutMs = Number(options.timeout);
    if (!Number.isFinite(timeoutMs) || timeoutMs < 0) throw new TypeError('timeout must be a number of milliseconds.');
    return { timeoutMs };
  };
  const textSpec = (value) => {
    if (value instanceof RegExp) return { regex: value.source, flags: value.flags };
    if (typeof value === 'string') return value;
    if (value === undefined || value === null) throw new TypeError('A text to match is required.');
    return String(value);
  };
  // Playwright pseudo-classes CSS does not know: :visible, :text-is(), :text(), :has-text().
  // A compound that uses them becomes a CSS step and filters; what follows it
  // continues as a descendant (space) or child (>) search inside the matches.
  const PSEUDO = /^:(visible|text-is|text|has-text)(?![\w-])/;
  const escapeRegex = (text) => text.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
  const pseudoFilter = (name, arg, alone) => {
    if (name === 'visible') return { by: 'filter', visible: true };
    if (name === 'text-is') return alone ? { by: 'text', value: arg, exact: true } : { by: 'filter', hasText: { regex: '^\\s*' + escapeRegex(arg.replace(/\s+/g, ' ').trim()) + '\\s*$', flags: '' } };
    return alone && name === 'text' ? { by: 'text', value: arg } : { by: 'filter', hasText: arg };
  };
  // One selector of a list: the CSS it holds and the filters its pseudo-classes add.
  const selectorPartSteps = (selector) => {
    const steps = [];
    let css = '';
    let compound = '';
    let filters = [];
    let combinator = '';
    let quote = '';
    let depth = 0;
    const flush = (final) => {
      if (filters.length === 0) {
        css += combinator + compound;
      } else {
        if (combinator.trim() === '+' || combinator.trim() === '~') throw new TypeError('locator(): a sibling combinator (+ or ~) cannot follow :visible, :text() or :has-text(); put the pseudo-class on the last element of the selector.');
        const base = compound.trim();
        const alone = base === '' && css === '' && steps.length === 0 && filters.length === 1;
        const filterSteps = filters.map((f) => pseudoFilter(f.name, f.arg, alone));
        if (alone && filterSteps[0].by === 'text') {
          steps.push(filterSteps[0]);
        } else {
          const prefix = steps.length > 0 && css === '' && combinator.trim() === '>' ? ':scope > ' : css + combinator;
          steps.push({ by: 'css', selector: (prefix + (base || '*')).trim() }, ...filterSteps);
        }
        css = '';
      }
      if (final && css.trim()) steps.push({ by: 'css', selector: steps.length > 0 && css.trim().indexOf('>') === 0 ? ':scope ' + css.trim() : css.trim() });
      compound = '';
      filters = [];
      combinator = '';
    };
    for (let at = 0; at < selector.length; at += 1) {
      const char = selector[at];
      if (quote) { compound += char; if (char === quote && selector[at - 1] !== '\\') quote = ''; continue; }
      if (char === '"' || char === "'") { quote = char; compound += char; continue; }
      if (char === '(' || char === '[') depth += 1;
      if (char === ')' || char === ']') depth -= 1;
      if (depth === 0 && char === ':') {
        const pseudo = PSEUDO.exec(selector.slice(at));
        if (pseudo) {
          let arg = '';
          at += pseudo[0].length;
          if (pseudo[1] !== 'visible') {
            const open = /^\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)]*?))\s*\)/s.exec(selector.slice(at));
            if (!open) throw new TypeError('locator(): :' + pseudo[1] + '() needs a text, for example :' + pseudo[1] + '("Save").');
            arg = open[1] !== undefined ? open[1] : open[2] !== undefined ? open[2] : open[3];
            at += open[0].length;
          }
          at -= 1;
          filters.push({ name: pseudo[1], arg });
          continue;
        }
      }
      if (depth === 0 && /[\s>+~]/.test(char) && compound.trim() !== '') {
        let next = at;
        while (next < selector.length && /[\s>+~]/.test(selector[next])) next += 1;
        const joined = selector.slice(at, next);
        if (filters.length > 0) {
          flush(false);
        } else {
          css += combinator + compound;
          compound = '';
        }
        combinator = /[>+~]/.test(joined) ? ' ' + joined.trim() + ' ' : ' ';
        at = next - 1;
        continue;
      }
      compound += char;
    }
    if (steps.length === 0 && filters.length === 0) return [{ by: 'css', selector }];
    flush(true);
    return steps;
  };
  // The selector list's parts at its top-level commas; a comma in quotes, (), [] or escaped stays in its part.
  const selectorListParts = (selector) => {
    const parts = [];
    let start = 0;
    let quote = '';
    let depth = 0;
    for (let at = 0; at < selector.length; at += 1) {
      const char = selector[at];
      if (char === '\\') { at += 1; continue; }
      if (quote) { if (char === quote) quote = ''; continue; }
      if (char === '"' || char === "'") quote = char;
      else if (char === '(' || char === '[') depth += 1;
      else if (char === ')' || char === ']') depth -= 1;
      else if (char === ',' && depth === 0) { parts.push(selector.slice(start, at).trim()); start = at + 1; }
    }
    parts.push(selector.slice(start).trim());
    return parts;
  };
  // A list of plain CSS stays one CSS step; with pseudo-classes in it, each part
  // becomes a chain of an 'or' step (Playwright: the matches of all parts, in document order).
  const selectorSteps = (selector) => {
    if (typeof selector !== 'string' || selector === '') throw new TypeError('locator() needs a CSS selector string.');
    if (selector.indexOf('text=') === 0) {
      const raw = selector.slice(5);
      const quoted = /^"(.*)"$/s.exec(raw);
      return quoted ? [{ by: 'text', value: quoted[1], exact: true }] : [{ by: 'text', value: raw }];
    }
    const parts = selectorListParts(selector);
    if (parts.length === 1) return selectorPartSteps(selector);
    const chains = parts.map(selectorPartSteps);
    if (chains.every((chain) => chain.length === 1 && chain[0].by === 'css')) return [{ by: 'css', selector }];
    return [{ by: 'or', chains }];
  };
  const byRole = (role, options) => ({
    by: 'role',
    role: String(role),
    ...(options && options.name !== undefined ? { name: textSpec(options.name) } : {}),
    ...(options && options.exact === true ? { exact: true } : {}),
  });
  const byText = (by, value, options) => ({
    by,
    value: textSpec(value),
    ...(options && options.exact === true ? { exact: true } : {}),
  });
  const optionValues = (value) => {
    const list = Array.isArray(value) ? value : [value];
    return list.map((entry) => {
      if (entry && typeof entry === 'object') {
        if (entry.value !== undefined) return String(entry.value);
        if (entry.label !== undefined) return String(entry.label);
        throw new TypeError('selectOption takes a value or label, for example { label: "Red" }.');
      }
      return String(entry);
    });
  };
  const notAvailable = (name, instead) => {
    const stub = function () {
      throw new TypeError(name + ' is not available in a Browser program. ' + instead);
    };
    stub.unavailable = true;
    return stub;
  };
  const methodsOf = (holder) => Object.getOwnPropertyNames(holder).filter((name) => {
    if (name === 'constructor' || name === 'toJSON' || name.charAt(0) === '_') return false;
    const own = Object.getOwnPropertyDescriptor(holder, name);
    return own.get !== undefined || (typeof own.value === 'function' && own.value.unavailable !== true);
  }).join(', ');
  // A Playwright call this library lacks names what there is, instead of "not a function".
  const withMissingHint = (kind, object, holder) => new Proxy(object, {
    get(target, key, receiver) {
      if (typeof key !== 'string' || key in target || key === 'then' || !/^[a-z$]/.test(key)) return Reflect.get(target, key, receiver);
      return notAvailable(kind + '.' + key + '()', 'A ' + kind + ' has: ' + methodsOf(holder) + '.');
    },
  });
  const NO_HANDLES = 'Handles do not exist here: page.evaluate and locator.evaluate return JSON values.';
  const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  // A list copy holds at most this many matches, each string cut at LIST_COPY_CHARS (longer reads go to the page).
  const LIST_COPY_LIMIT = 1000;
  const LIST_COPY_CHARS = 2000;
  const CACHED_READS = { text: 'text', innerText: 'innerText', value: 'value', visible: 'visible', enabled: 'enabled', checked: 'checked' };
  const MISS = {};
  // A locator read answered from a list copy; MISS when the copy lacks it or cut it.
  const fromCopy = (copy, what) => {
    const cut = copy.cut || [];
    if (what && typeof what === 'object') {
      if (typeof what.attr !== 'string') return MISS;
      const key = hasOwn(copy.attrs, what.attr) ? what.attr : what.attr.toLowerCase();
      if (cut.includes('@' + key)) return MISS;
      return hasOwn(copy.attrs, key) ? copy.attrs[key] : null;
    }
    const field = CACHED_READS[what];
    return field === undefined || cut.includes(field) ? MISS : copy[field];
  };
  // Copies of a list's matches (by tab and locator chain), current while no write,
  // navigation, wait or timer has run since: reads of list.nth(i) are answered
  // from them. all() takes them; so does the second nth read of a list.
  const listCopies = new Map();
  const nthReadSeen = new Map();
  // Enqueues its readAll when called (async functions run to their first await), keeping op order.
  const copyList = async (tabId, chain) => {
    const read = await runValue({ op: 'readAll', target: { tabId, chain }, tabId, fields: { copy: { what: { element: { maxChars: LIST_COPY_CHARS } } } }, limit: LIST_COPY_LIMIT });
    for (const [key, entry] of listCopies) if (entry.epoch !== pageEpoch) listCopies.delete(key);
    const entry = { epoch: pageEpoch, copies: read.rows.map((row) => row.copy), total: read.total };
    listCopies.set(stringify([tabId, chain]), entry);
    return entry;
  };
  // A read of list.nth(i) from the list's copies: MISS, { value }, or a promise of either once the list is copied.
  const listCopyRead = (tabId, chain, what) => {
    const last = chain[chain.length - 1];
    if (chain.length < 2 || last.by !== 'nth' || last.index < 0) return MISS;
    if (!(what && typeof what === 'object' && typeof what.attr === 'string') && CACHED_READS[what] === undefined) return MISS;
    const list = chain.slice(0, -1);
    const key = stringify([tabId, list]);
    const answer = (entry) => {
      const copy = entry.copies[last.index];
      const value = copy && entry.epoch === pageEpoch ? fromCopy(copy, what) : MISS;
      return value === MISS ? MISS : { value };
    };
    const entry = listCopies.get(key);
    if (entry && entry.epoch === pageEpoch) return answer(entry);
    // One read of list.nth(i) is a plain read; the second copies the list.
    if (nthReadSeen.get(key) !== pageEpoch) {
      nthReadSeen.set(key, pageEpoch);
      return MISS;
    }
    return copyList(tabId, list).then(answer);
  };
  const fieldSpec = (spec) => {
    if (spec && typeof spec === 'object') return spec;
    const text = String(spec);
    if (text === 'text') return { what: 'text' };
    if (text === 'value') return { what: 'value' };
    const at = /^([\s\S]*?)\s*@([A-Za-z_][\w.:-]*)$/.exec(text);
    if (at && !at[1].endsWith('\\')) return { what: at[2].toLowerCase() === 'html' ? 'html' : { attr: at[2] }, ...(at[1] ? { sel: at[1] } : {}) };
    return { what: 'text', sel: text };
  };
  const warnTruncated = (read) => {
    if (read.truncated === true) console.warn('Only the first ' + read.rows.length + ' of ' + read.total + ' matches were read; narrow the locator or pass a limit.');
  };

  class Locator {
    constructor(tabId, chain) {
      this.tabId = tabId;
      this.chain = chain;
      return withMissingHint('locator', this, Locator.prototype);
    }
    toJSON() { return { __browserLocator: true, tabId: this.tabId, chain: this.chain }; }
    _with(...steps) { return new Locator(this.tabId, [...this.chain, ...steps]); }
    _op(op, options) { return { ...op, target: { tabId: this.tabId, chain: this.chain }, tabId: this.tabId, ...timeoutOf(options) }; }
    _write(op, options) { return runWrite(this._op(op, options)); }
    _read(what, options) {
      const read = () => runValue(this._op({ op: 'read', what }, options));
      const copied = listCopyRead(this.tabId, this.chain, what);
      if (copied === MISS) return read();
      if (copied instanceof Promise) return copied.then((late) => (late === MISS ? read() : late.value));
      return Promise.resolve(copied.value);
    }

    locator(selector) { return this._with(...selectorSteps(selector)); }
    getByRole(role, options) { return this._with(byRole(role, options)); }
    getByText(value, options) { return this._with(byText('text', value, options)); }
    getByLabel(value, options) { return this._with(byText('label', value, options)); }
    getByPlaceholder(value, options) { return this._with(byText('placeholder', value, options)); }
    getByTestId(id) { return this.locator('[data-testid=' + stringify(String(id)) + ']'); }
    nth(index) {
      if (!Number.isInteger(index)) throw new TypeError('nth() needs an integer.');
      return this._with({ by: 'nth', index });
    }
    first() { return this._with({ by: 'nth', index: 0 }); }
    last() { return this._with({ by: 'nth', index: -1 }); }
    filter(options) {
      const step = { by: 'filter' };
      if (options && options.hasText !== undefined) step.hasText = textSpec(options.hasText);
      if (options && options.hasNotText !== undefined) step.hasNotText = textSpec(options.hasNotText);
      if (options && typeof options.visible === 'boolean') step.visible = options.visible;
      return this._with(step);
    }

    click(options) { return this._write({ op: options && options.clickCount === 2 ? 'dblclick' : 'click' }, options); }
    tap(options) { return this.click(options); }
    dblclick(options) { return this._write({ op: 'dblclick' }, options); }
    hover(options) { return this._write({ op: 'hover' }, options); }
    check(options) { return this._write({ op: 'check' }, options); }
    uncheck(options) { return this._write({ op: 'uncheck' }, options); }
    setChecked(checked, options) { return this._write({ op: checked ? 'check' : 'uncheck' }, options); }
    fill(value, options) { return this._write({ op: 'fill', value: String(value) }, options); }
    clear(options) { return this._write({ op: 'fill', value: '' }, options); }
    type(value, options) { return this._write({ op: 'type', value: String(value) }, options); }
    pressSequentially(value, options) { return this.type(value, options); }
    press(key, options) { return this._write({ op: 'press', key: String(key) }, options); }
    selectOption(value, options) { return this._write({ op: 'selectOption', values: optionValues(value) }, options); }

    textContent(options) { return this._read('text', options); }
    innerText(options) { return this._read('innerText', options); }
    inputValue(options) { return this._read('value', options); }
    getAttribute(name, options) { return this._read({ attr: String(name) }, options); }
    count() { return this._read('count'); }
    isVisible() { return this._read('visible'); }
    isHidden() { return this._read('visible').then((visible) => !visible); }
    isEnabled() { return this._read('enabled'); }
    isDisabled() { return this._read('enabled').then((enabled) => !enabled); }
    isChecked() { return this._read('checked'); }
    innerHTML(options) { return this._read('innerHTML', options); }
    outerHTML(options) { return this._read('outerHTML', options); }
    evaluate(fn, arg) { return runPageScript({ target: { tabId: this.tabId, chain: this.chain }, tabId: this.tabId }, fn, arg); }
    evaluateAll(fn, arg) { return runPageScript({ target: { tabId: this.tabId, chain: this.chain }, tabId: this.tabId, all: true }, fn, arg); }

    // One operation copies the matches, so reads on each returned locator cost none until the page changes.
    async all() {
      const { total } = await copyList(this.tabId, this.chain);
      const out = [];
      for (let index = 0; index < total; index += 1) out.push(this.nth(index));
      return out;
    }
    async readAll(fields, options) {
      if (!fields || typeof fields !== 'object') throw new TypeError('readAll() needs { name: "css" | "css@attr" | "@attr" | "text" | "value" }.');
      const specs = {};
      for (const name of Object.keys(fields)) specs[name] = fieldSpec(fields[name]);
      const read = await runValue(this._op({ op: 'readAll', fields: specs, ...(options && options.limit !== undefined ? { limit: options.limit } : {}) }, options));
      warnTruncated(read);
      return read.rows;
    }
    async allTextContents() { return (await this.readAll({ text: 'text' })).map((row) => row.text); }
    async allInnerTexts() { return (await this.readAll({ text: { what: 'innerText' } })).map((row) => row.text); }
    async rows(options) {
      const limit = options && options.limit !== undefined ? Number(options.limit) : 5000;
      const out = [];
      let offset = 0;
      for (;;) {
        const page = await runValue(this._op({
          op: 'rows',
          offset,
          limit: Math.min(200, limit - out.length),
          ...(options && options.fields ? { fields: options.fields } : {}),
          ...(options && options.maxChars !== undefined ? { maxChars: options.maxChars } : {}),
        }, options));
        out.push(...page.rows);
        if (page.nextOffset === undefined || out.length >= limit) return out;
        offset = page.nextOffset;
      }
    }
    async waitFor(options) {
      await runValue(this._op({ op: 'waitFor', state: (options && options.state) || 'visible' }, options));
    }
  }
  for (const [name, instead] of Object.entries({
    evaluateHandle: NO_HANDLES,
    elementHandle: 'Locators are found again on each use; keep the locator.',
    elementHandles: 'Use all() for one locator per match, or readAll() to read them in one operation.',
    text: 'Use textContent() or innerText().',
    value: 'Use inputValue().',
    boundingBox: 'Layout is not read; check isVisible().',
    scrollIntoViewIfNeeded: 'Actions scroll to their element themselves; for a plain scroll use the single-step scroll action outside the program.',
    focus: 'Use click(), or fill()/press(), which focus the element themselves.',
    blur: 'Use press("Tab") or click another element.',
    dispatchEvent: 'Use the action itself: click(), fill(), check(), selectOption() or press().',
    dragTo: 'Use the single-step drag action outside the program.',
    setInputFiles: 'Use the single-step upload_files action outside the program.',
    selectText: 'Use fill() to replace the content.',
    screenshot: 'Use page.screenshot().',
  })) {
    Locator.prototype[name] = notAvailable('locator.' + name + '()', instead);
  }

  const WAIT_KEYS = { selector: 1, state: 1, url: 1, text: 1, load: 1, waitUntil: 1, timeout: 1 };
  const LOAD_STATES = { load: 'load', domcontentloaded: 'domcontentloaded', networkidle: 'load', commit: 'domcontentloaded' };
  const WAIT_FORMS = 'Wait for something: page.waitFor({ selector: "css", state: "visible" }), page.waitFor({ text: "Saved" }), page.waitFor({ url: /\\/done/ }) or page.waitFor({ load: "load" }); pause with page.waitForTimeout(ms).';
  // page.waitFor's condition from the fields given: a selector, a load state, a URL, a text, or a bare pause.
  const waitCondition = (condition) => {
    if (typeof condition === 'number') return { pause: condition };
    if (typeof condition === 'string') return { selector: condition };
    if (typeof condition === 'function') throw new TypeError('page.waitFor(fn) is not available: use page.waitForFunction(fn). ' + WAIT_FORMS);
    if (!condition || typeof condition !== 'object') throw new TypeError('page.waitFor() needs a condition. ' + WAIT_FORMS);
    const unknown = Object.keys(condition).filter((key) => WAIT_KEYS[key] !== 1);
    if (unknown.length > 0) throw new TypeError('page.waitFor() does not take ' + unknown.join(', ') + '. ' + WAIT_FORMS);
    const spec = { ...condition };
    const load = spec.load !== undefined ? spec.load : spec.waitUntil;
    delete spec.waitUntil;
    if (load !== undefined) spec.load = load === true ? 'load' : LOAD_STATES[load];
    if (load !== undefined && spec.load === undefined) throw new TypeError('page.waitFor() load must be "load" or "domcontentloaded". ' + WAIT_FORMS);
    if (spec.selector === undefined && typeof spec.state === 'string' && LOAD_STATES[spec.state] !== undefined) {
      spec.load = spec.load || LOAD_STATES[spec.state];
      delete spec.state;
    }
    if (spec.selector === undefined && spec.state !== undefined) throw new TypeError('page.waitFor() state "' + spec.state + '" needs a selector. ' + WAIT_FORMS);
    if (spec.selector === undefined && spec.url === undefined && spec.text === undefined && spec.load === undefined) {
      if (spec.timeout === undefined) throw new TypeError('page.waitFor() needs a condition. ' + WAIT_FORMS);
      return { pause: spec.timeout };
    }
    return spec;
  };

  // page.url() and page.title() answer through an op, so they return a Promise
  // (Playwright's are synchronous). Used as a string, it names the call and the
  // fix instead of failing with "not a function" or reading "[object Promise]".
  const pendingCalls = new WeakMap();
  class PendingText extends Promise {
    static get [Symbol.species]() { return Promise; }
  }
  const notAwaited = (promise, use) => new TypeError(pendingCalls.get(promise) + ' returns a Promise in a Browser program, not a string: write (await ' + pendingCalls.get(promise) + ')' + use);
  for (const name of Object.getOwnPropertyNames(String.prototype)) {
    if (name === 'constructor') continue;
    const use = name === 'length' ? '.length' : '.' + name + '(…)';
    Object.defineProperty(PendingText.prototype, name, { get() { throw notAwaited(this, use); } });
  }
  Object.defineProperty(PendingText.prototype, Symbol.toPrimitive, { value() { throw notAwaited(this, ' to get the string'); } });
  const pendingText = (call, promise) => {
    const pending = new PendingText((resolve, reject) => { promise.then(resolve, reject); });
    pendingCalls.set(pending, call);
    return pending;
  };

  class Page {
    constructor(tabId) {
      this.tabId = tabId;
      // What browser.tabs() read about the tab (owner, visible, ...); null on other pages.
      this.info = null;
      return withMissingHint('page', this, Page.prototype);
    }
    toJSON() { return { __browserPage: true, tabId: this.tabId }; }
    get keyboard() {
      const tabId = this.tabId;
      return Object.freeze({
        press(key, options) { return runValue({ op: 'press', key: String(key), tabId, ...timeoutOf(options) }); },
        type(value, options) { return runValue({ op: 'type', value: String(value), tabId, ...timeoutOf(options) }); },
        insertText(value) { return runValue({ op: 'type', value: String(value), tabId }); },
        down: notAvailable('page.keyboard.down()', 'Use page.keyboard.press("Shift+ArrowDown") with the whole chord, or locator.press(key).'),
        up: notAvailable('page.keyboard.up()', 'Use page.keyboard.press(key) with the whole chord, or locator.press(key).'),
      });
    }
    get mouse() {
      const tabId = this.tabId;
      const point = (x, y) => {
        if (typeof x !== 'number' || typeof y !== 'number') throw new TypeError('page.mouse takes viewport coordinates x and y in CSS pixels.');
        return { x, y };
      };
      return Object.freeze({
        click(x, y, options) {
          return runWrite({ op: 'mouseClick', tabId, ...point(x, y), ...(options && options.button ? { button: options.button } : {}), ...(options && options.clickCount ? { clickCount: options.clickCount } : {}) });
        },
        dblclick(x, y, options) {
          return runWrite({ op: 'mouseClick', tabId, ...point(x, y), clickCount: 2, ...(options && options.button ? { button: options.button } : {}) });
        },
        move(x, y) { return runValue({ op: 'mouseMove', tabId, ...point(x, y) }); },
        wheel(deltaX, deltaY, options) {
          const at = options && typeof options.x === 'number' && typeof options.y === 'number' ? point(options.x, options.y) : { x: 1, y: 1 };
          return runValue({ op: 'mouseWheel', tabId, ...at, deltaX: Number(deltaX) || 0, deltaY: Number(deltaY) || 0 });
        },
        down: notAvailable('page.mouse.down()', 'Use page.mouse.click(x, y) or locator.click().'),
        up: notAvailable('page.mouse.up()', 'Use page.mouse.click(x, y) or locator.click().'),
      });
    }
    _load(op, options) {
      const wait = options && options.waitUntil === 'domcontentloaded' ? { wait: 'domcontentloaded' } : {};
      return runValue({ ...op, tabId: this.tabId, ...wait, ...timeoutOf(options) });
    }
    goto(url, options) { return this._load({ op: 'goto', url: String(url) }, options); }
    goBack(options) { return this._load({ op: 'back' }, options); }
    back(options) { return this.goBack(options); }
    reload(options) { return this._load({ op: 'reload' }, options); }
    url() { return pendingText('page.url()', runValue({ op: 'url', tabId: this.tabId })); }
    title() { return pendingText('page.title()', runValue({ op: 'title', tabId: this.tabId })); }
    content() { return this.locator('html').first().outerHTML(); }
    async close() { await runValue({ op: 'closeTab', tabId: this.tabId }); }
    // Takes control of this page (select_tab): a user's page needs it before a write.
    async bringToFront() { await runValue({ op: 'selectTab', tabId: this.tabId }); }
    // mark_tab: the page stays open for the next turn, or after this one with { deliverable: true }.
    keep(options) {
      return runValue({ op: 'keep', tabId: this.tabId, ...(options && options.deliverable === true ? { deliverable: true } : {}) });
    }
    // show_tab: puts this page in front of the user; control and turn-end retention do not change.
    async show() {
      const shown = await runValue({ op: 'show', tabId: this.tabId });
      return {
        shown: shown.shown === true,
        ...(shown.pending === true ? { pending: true } : {}),
        panelVisible: shown.panelVisible === true,
        ...(typeof shown.notice === 'string' ? { notice: shown.notice } : {}),
      };
    }

    _locator(steps) { return new Locator(this.tabId, steps); }
    locator(selector) { return this._locator(selectorSteps(selector)); }
    getByRole(role, options) { return this._locator([byRole(role, options)]); }
    getByText(value, options) { return this._locator([byText('text', value, options)]); }
    getByLabel(value, options) { return this._locator([byText('label', value, options)]); }
    getByPlaceholder(value, options) { return this._locator([byText('placeholder', value, options)]); }
    getByTestId(id) { return this.locator('[data-testid=' + stringify(String(id)) + ']'); }
    ref(ref) { return this._locator([{ by: 'ref', ref: String(ref) }]); }

    click(selector, options) { return this.locator(selector).click(options); }
    tap(selector, options) { return this.locator(selector).tap(options); }
    dblclick(selector, options) { return this.locator(selector).dblclick(options); }
    hover(selector, options) { return this.locator(selector).hover(options); }
    fill(selector, value, options) { return this.locator(selector).fill(value, options); }
    type(selector, value, options) { return this.locator(selector).type(value, options); }
    press(selector, key, options) { return this.locator(selector).press(key, options); }
    check(selector, options) { return this.locator(selector).check(options); }
    uncheck(selector, options) { return this.locator(selector).uncheck(options); }
    selectOption(selector, value, options) { return this.locator(selector).selectOption(value, options); }
    textContent(selector, options) { return this.locator(selector).textContent(options); }
    innerText(selector, options) { return this.locator(selector).innerText(options); }
    inputValue(selector, options) { return this.locator(selector).inputValue(options); }
    getAttribute(selector, name, options) { return this.locator(selector).getAttribute(name, options); }
    innerHTML(selector, options) { return this.locator(selector).innerHTML(options); }
    isVisible(selector) { return this.locator(selector).isVisible(); }
    isEnabled(selector) { return this.locator(selector).isEnabled(); }
    isChecked(selector) { return this.locator(selector).isChecked(); }
    $(selector) { return Promise.resolve(this.locator(selector).first()); }
    $$(selector) { return this.locator(selector).all(); }

    async waitFor(condition) {
      const spec = waitCondition(condition);
      if (spec.pause !== undefined) {
        await globalThis.sleep(spec.pause);
        return;
      }
      const steps = spec.selector !== undefined ? selectorSteps(spec.selector) : undefined;
      await runValue({
        op: 'waitFor',
        tabId: this.tabId,
        ...(steps ? { target: { tabId: this.tabId, chain: steps } } : {}),
        ...(spec.state ? { state: spec.state } : {}),
        ...(spec.url !== undefined ? { url: textSpec(spec.url) } : {}),
        ...(spec.text !== undefined ? { text: textSpec(spec.text) } : {}),
        ...(spec.load ? { load: spec.load } : {}),
        ...timeoutOf(spec),
      });
    }
    waitForLoadState(state, options) {
      return this.waitFor({ load: state === 'domcontentloaded' ? 'domcontentloaded' : 'load', ...(options && options.timeout !== undefined ? { timeout: options.timeout } : {}) });
    }
    waitForURL(url, options) { return this.waitFor({ url, ...(options && options.timeout !== undefined ? { timeout: options.timeout } : {}) }); }
    waitForTimeout(ms) { return globalThis.sleep(ms); }
    async waitForSelector(selector, options) {
      const locator = this.locator(selector);
      await locator.waitFor(options);
      return locator;
    }
    // Waits behind the ops already called, as in Promise.all([page.waitForNavigation(), link.click()]).
    async waitForNavigation(options) {
      await opsIdle();
      await this.waitForLoadState('load', options);
    }
    async waitForResponse(urlIncludes, options) {
      if (typeof urlIncludes !== 'string') throw new TypeError('waitForResponse() takes part of the URL as a string.');
      const afterSequence = await runValue({ op: 'networkCheckpoint', tabId: this.tabId });
      await opsIdle();
      return runValue({ op: 'waitForResponse', urlIncludes, afterSequence, tabId: this.tabId, ...timeoutOf(options) });
    }
    observe(options) { return runValue({ op: 'observe', tabId: this.tabId, ...(options && options.mode ? { mode: options.mode } : {}) }); }
    evaluate(fn, arg) { return runPageScript({ tabId: this.tabId }, fn, arg); }
    $eval(selector, fn, arg) { return this.locator(selector).first().evaluate(fn, arg); }
    $$eval(selector, fn, arg) { return this.locator(selector).evaluateAll(fn, arg); }
    waitForFunction(fn, arg, options) { return runPageScript({ tabId: this.tabId, poll: true, ...timeoutOf(options) }, fn, arg); }
    async screenshot(options) {
      await runValue({ op: 'screenshot', tabId: this.tabId, ...(options && options.fullPage === true ? { fullPage: true } : {}) });
      return { attached: true };
    }
    handleDialog(options) {
      if (!options || typeof options.dialogId !== 'string' || (options.action !== 'accept' && options.action !== 'dismiss')) {
        throw new TypeError("handleDialog() needs { dialogId, action: 'accept' | 'dismiss', promptText? }.");
      }
      return runValue({ op: 'handleDialog', dialogId: options.dialogId, action: options.action, tabId: this.tabId, ...(typeof options.promptText === 'string' ? { promptText: options.promptText } : {}) });
    }
  }
  for (const [name, instead] of Object.entries({
    evaluateHandle: NO_HANDLES,
    addScriptTag: 'Run the code with page.evaluate(() => ...) instead.',
    addInitScript: 'Run the code with page.evaluate(() => ...) after the page loads.',
    exposeFunction: 'A page script cannot call back into the program: pass what it needs as arg and use what it returns.',
    context: 'A program has no browser context: use browser.tabs() and browser.newPage(url).',
    frames: 'Locators already reach into iframes: use page.locator(css) directly.',
    mainFrame: 'Locators already reach into iframes: use page.locator(css) directly.',
    frame: 'Locators already reach into iframes: use page.locator(css) directly.',
    frameLocator: 'Locators already reach into iframes: use page.locator(css) directly.',
    setViewportSize: 'The viewport is fixed.',
    pdf: 'Use page.screenshot().',
    on: 'A JavaScript dialog throws JsDialogActive (with .dialog.dialogId) from the call it interrupted; read it with page.observe(), then page.handleDialog({ dialogId, action }).',
    once: 'A JavaScript dialog throws JsDialogActive (with .dialog.dialogId) from the call it interrupted; read it with page.observe(), then page.handleDialog({ dialogId, action }).',
    waitForEvent: 'A click that opens a tab returns it as { popup }.',
    route: 'Requests cannot be intercepted.',
    setContent: 'Use page.goto(url).',
  })) {
    Page.prototype[name] = notAvailable('page.' + name + '()', instead);
  }

  // One list_tabs row as a page's info: what the tab was when browser.tabs() read it.
  const tabInfo = (entry) => Object.freeze({
    url: typeof entry.url === 'string' ? entry.url : '',
    title: typeof entry.title === 'string' ? entry.title : '',
    kind: entry.surfaceKind === 'miniapp' ? 'miniapp' : 'web',
    ...(entry.owner === 'agent' || entry.owner === 'user' ? { owner: entry.owner } : {}),
    ...(typeof entry.retention === 'string' ? { retention: entry.retention } : {}),
    current: entry.current === true,
    visible: entry.visible === true,
    asleep: entry.asleep === true,
    takenOverLastTurn: entry.takenOverLastTurn === true,
  });

  const browserApi = Object.freeze({
    errors: Object.freeze(errors),
    async page() {
      const list = await runValue({ op: 'tabs' });
      if (typeof list.currentTabId !== 'number') {
        throw new BrowserError({
          code: 'TAB_NOT_CONTROLLED',
          message: 'TAB_NOT_CONTROLLED: browser.page() found no page to work on.',
          recovery: 'Pick a page from browser.tabs() and call page.bringToFront() on it, or open one with browser.newPage(url).',
        });
      }
      return new Page(list.currentTabId);
    },
    async tabs() {
      const list = await runValue({ op: 'tabs' });
      return (list.tabs || []).map((entry) => {
        const page = new Page(entry.tabId);
        if (typeof entry.url === 'string') page.lastUrl = entry.url;
        if (typeof entry.title === 'string') page.lastTitle = entry.title;
        page.current = entry.current === true;
        page.info = tabInfo(entry);
        return page;
      });
    },
    // The Browser panel as list_tabs reports it: is it on screen, and which page it shows.
    // current: false only reads the list: it does not resolve (or open) the page browser.page() uses.
    async panel() {
      const list = await runValue({ op: 'tabs', current: false });
      return Object.freeze({
        visible: list.panelVisible === true,
        visibleTabId: typeof list.visibleTabId === 'number' ? list.visibleTabId : null,
      });
    },
    async newPage(url, options) {
      if (typeof url !== 'string') throw new TypeError('browser.newPage() needs an http(s) URL.');
      const opened = await runValue({ op: 'newPage', url });
      const page = new Page(opened.tabId);
      // open_tab { url, show: true }: the new page goes in front of the user too.
      if (options && options.show === true) await page.show();
      return page;
    },
  });
  globalThis.browser = withMissingHint('browser', browserApi, browserApi);
  Object.assign(globalThis, errors);

  const revive = (value) => {
    if (Array.isArray(value)) return value.map(revive);
    if (!value || typeof value !== 'object') return value;
    if (value.__browserPage === true) return new Page(value.tabId);
    if (value.__browserLocator === true) return new Locator(value.tabId, value.chain);
    const out = {};
    for (const key of Object.keys(value)) out[key] = revive(value[key]);
    return out;
  };
  const initial = globalThis.__programInitialState;
  delete globalThis.__programInitialState;
  globalThis.state = typeof initial === 'string' ? revive(JSON.parse(initial)) : {};
})();
`;import{Script as Er}from"node:vm";var Ar="guest.js";var Ir=/^[^\n]*:(\d+)\n[^\n]*\n(?:([ \t]*)(\^+))?/u;var It=200;var Mt=80;function Mr(e){try{void new Er(`(async () => {
${e}
})`,{filename:Ar,lineOffset:-1});return void 0}catch(r){if(!(r instanceof Error)||r.name!=="SyntaxError")return void 0;const n=Ir.exec(r.stack??"");if(!n)return void 0;return{message:r.message,line:Number(n[1]),...n[3]?{column:(n[2]??"").length+1,width:n[3].length}:{}}}}function Rr(e,r,n,t=1){const s=String(r);const l=" ".repeat(s.length);const c=n!==void 0&&n-1>Mt?n-1-Mt:0;const p=e.slice(c,c+It);const h=c>0?"\u2026":"";const w=`  ${s} | ${h}${p}${c+It<e.length?"\u2026":""}`;if(n===void 0)return w;const v=n-1-c;const S=Math.max(1,Math.min(t,p.length-v));return`${w}
  ${l} | ${" ".repeat(h.length+v)}${"^".repeat(S)}`}function Or(e){let r=e.length;while(r>1&&(e[r-1]??"").trim()==="")r-=1;return r}function Rt(e,r){const n=e.split("\n");const t=Mr(e);const s=t?.line??r.line??n.length;const l=Or(n);const c=s>l;const p=c?l:Math.max(1,s);const h=c?void 0:t?.column;return{message:t?.message??r.message,line:p,...h===void 0?{}:{column:h},snippet:Rr(n[p-1]??"",p,h,t?.width)}}var se=3e4;function Ct(e,r,n,t){const s=e.newFunction("__programSleep",l=>{const c=e.newPromise();const p=e.getNumber(l);const h=Number.isFinite(p)?Math.min(Math.max(p,0),se):0;const w=setTimeout(()=>{r.delete(w);if(n()||!c.alive)return;c.resolve(e.undefined);c.dispose();queueMicrotask(t)},h);r.set(w,c);return c.handle});e.setProp(e.global,"__programSleep",s);s.dispose()}function Lt(e){for(const r of e.keys())clearTimeout(r);e.clear()}var Ot="a Browser program";var Cr="Wait for what you expect instead: locator.waitFor(), page.waitFor({ text }) or page.waitForURL().";var Ft=`
const __programSleepHost = globalThis.__programSleep;
delete globalThis.__programSleep;
const __programClearedTimers = new Set();
let __programTimerSeq = 0;
const __programDelay = (name, ms) => {
  const delay = ms === undefined ? 0 : Number(ms);
  if (!Number.isFinite(delay) || delay < 0) throw new RangeError(name + " needs a delay of 0 to ${se} ms.");
  if (delay > ${se}) throw new RangeError(name + " waits at most ${se} ms in ${Ot}; nothing waited. ${Cr}");
  return delay;
};
globalThis.setTimeout = function (callback, ms, ...args) {
  if (typeof callback !== "function") throw new TypeError("setTimeout in ${Ot} needs a function callback.");
  const delay = __programDelay("setTimeout", ms);
  const id = ++__programTimerSeq;
  __programSleepHost(delay).then(() => {
    if (__programClearedTimers.delete(id)) return;
    try {
      callback(...args);
    } catch (error) {
      console.error("Uncaught error in setTimeout callback: " + String(error));
    }
  });
  return id;
};
globalThis.clearTimeout = (id) => { if (typeof id === "number" && id > 0 && id <= __programTimerSeq) __programClearedTimers.add(id); };
globalThis.sleep = (ms) => __programSleepHost(__programDelay("sleep", ms));
`;var Dt="program.js";var Nt="browser_program_runtime.js";var Lr=200;function Fr(e,r,n,t){const s=e.newString(t);let l;try{l=e.callFunction(r,e.undefined,s)}finally{s.dispose()}if("value"in l){n.resolve(l.value);l.value.dispose();return}n.reject(l.error);l.error.dispose()}function Nr(e){return`(async () => {
${e}
})().then(__programSettle).then((value) => ({ ok: true, json: __programEncode(value, "The return value") }), (error) => ({ ok: false, error: __programDescribe(error) })).catch((error) => ({ ok: false, error: __programDescribe(error) }))`}var Jr=String.raw`
const __programParse = JSON.parse;
const __programStringify = JSON.stringify;
globalThis.__programDecode = (json) => __programParse(json);
const __programSettle = async (value, depth = 0) => {
  const item = await value;
  if (depth >= 4 || item === null || typeof item !== 'object' || typeof item.toJSON === 'function') return item;
  if (Array.isArray(item)) return Promise.all(item.map((entry) => __programSettle(entry, depth + 1)));
  if (Object.getPrototypeOf(item) !== Object.prototype) return item;
  const out = {};
  for (const name of Object.keys(item)) out[name] = await __programSettle(item[name], depth + 1);
  return out;
};
const __programEncode = (value, label) => {
  if (value === undefined) return undefined;
  const seen = new Set();
  const visit = (key, input, path) => {
    let item = input;
    if (item !== null && typeof item === 'object' && typeof item.toJSON === 'function') item = item.toJSON(key);
    if (item === null || typeof item === 'string' || typeof item === 'boolean') return item;
    if (typeof item === 'number') return Number.isFinite(item) ? item : null;
    if (item === undefined || typeof item === 'function' || typeof item === 'symbol') return undefined;
    if (typeof item === 'bigint') throw new TypeError(label + ' is not JSON at ' + path + ': BigInt; convert it with String() or Number().');
    if (item instanceof Map) throw new TypeError(label + ' is not JSON at ' + path + ': a Map; convert it with Object.fromEntries(map).');
    if (item instanceof Set) throw new TypeError(label + ' is not JSON at ' + path + ': a Set; convert it with Array.from(set).');
    if (item instanceof Promise) throw new TypeError(label + ' is not JSON at ' + path + ': a Promise; await it first.');
    if (seen.has(item)) throw new TypeError(label + ' is not JSON at ' + path + ': a circular reference.');
    seen.add(item);
    let out;
    if (Array.isArray(item)) {
      out = item.map((entry, index) => { const next = visit(String(index), entry, path + '[' + index + ']'); return next === undefined ? null : next; });
    } else {
      out = {};
      for (const name of Object.keys(item)) {
        const next = visit(name, item[name], path + '.' + name);
        if (next !== undefined) out[name] = next;
      }
    }
    seen.delete(item);
    return out;
  };
  const plain = visit('', value, '$');
  return plain === undefined ? undefined : __programStringify(plain);
};
const __programDescribe = (error) => {
  if (error && typeof error === 'object') {
    const read = (key) => { try { const v = error[key]; return typeof v === 'string' ? v : undefined; } catch { return undefined; } };
    return { name: read('name') || 'Error', message: read('message') || String(error), code: read('code'), recovery: read('recovery'), stack: read('stack') };
  }
  return { name: 'Error', message: String(error) };
};
globalThis.__programEncodeState = () => __programEncode(globalThis.state === undefined ? {} : globalThis.state, 'state');
`;function Dr(e){const r=e?new RegExp(`${Dt.replace(".","\\.")}:(\\d+)`,"u").exec(e):null;const n=r?Number(r[1])-1:void 0;return n!==void 0&&n>=1?n:void 0}function B(e,r){const n=e[r];return typeof n==="string"&&n?n:void 0}var Ht={kind:"timeout",name:"TimeoutError",message:"The program ran past its time limit."};function Hr(e,r,n){if(/out of memory/iu.test(e)||r==="InternalError"&&/memory/iu.test(e)){return"memory"}return n?"browser":"guest"}function Jt(e,r){if(r)return Ht;const n=e&&typeof e==="object"?e:{};const t=B(n,"message")??String(e);const s=B(n,"name")??"Error";const l=B(n,"code");const c=B(n,"recovery");const p=Dr(B(n,"stack"));return{kind:Hr(t,s,l),name:s,message:t,...l?{code:l}:{},...c?{recovery:c}:{},...p!==void 0?{line:p}:{}}}function Br(e,r){if(e.name!=="SyntaxError")return e;const n=Rt(r,{message:e.message,...e.line===void 0?{}:{line:e.line}});return{...e,message:n.message,line:n.line,...n.column===void 0?{}:{column:n.column},snippet:n.snippet}}var Ne=class{constructor(r,n,t){this.runtime=r;this.context=n;this.input=t;r.setMemoryLimit(t.maxHeapBytes);r.setMaxStackSize(1024*1024);r.setInterruptHandler(()=>{if(!this.interrupted&&Date.now()>t.deadlineAt){this.interrupted=true;this.notifyInterrupted?.()}return this.interrupted})}runtime;context;input;pending=new Set;sleeps=new Map;decoder;encodeState;root;ended=false;interrupted=false;notifyInterrupted;interruption=new Promise(r=>{this.notifyInterrupted=()=>r(void 0)});get stopped(){return this.ended||this.interrupted}pump=()=>{if(this.stopped)return;const r=this.runtime.executePendingJobs();if("error"in r&&r.error)r.error.dispose()};settleLater(r,n){queueMicrotask(()=>{this.pending.delete(r);if(this.stopped||!r.alive)return;n();r.dispose();this.pump()})}async answerOp(r,n){let t;try{t=await this.input.callOp(n)}catch(s){this.settleLater(r,()=>{const l=this.context.newError(s instanceof Error?s.message:String(s));r.reject(l);l.dispose()});return}this.settleLater(r,()=>{if(this.decoder)Fr(this.context,this.decoder,r,t)})}installHost(){const{context:r,input:n}=this;const t=r.newFunction("__programOp",l=>{const c=r.newPromise();this.pending.add(c);te(this.answerOp(c,r.getString(l)));return c.handle});r.setProp(r.global,"__programOp",t);t.dispose();Ct(r,this.sleeps,()=>this.stopped,this.pump);const s=r.newFunction("__programConsole",l=>{if(!this.ended&&r.typeof(l)==="string"){n.onConsole(r.getString(l))}});r.setProp(r.global,"__programConsole",s);s.dispose();if(n.initialStateJson!==void 0){const l=r.newString(n.initialStateJson);r.setProp(r.global,"__programInitialState",l);l.dispose()}}setup(){const{context:r}=this;const n=r.evalCode(`${Jr}
${Ft}
${At}`,Nt);if("error"in n&&n.error){const s=r.dump(n.error);n.error.dispose();throw new Error(`Browser program setup failed: ${JSON.stringify(s)}`)}n.value.dispose();this.decoder=r.getProp(r.global,"__programDecode");this.encodeState=r.getProp(r.global,"__programEncodeState");const t=r.evalCode("delete globalThis.__programDecode; delete globalThis.__programEncodeState;",Nt);if("value"in t)t.value.dispose();else t.error.dispose()}async run(r){const{context:n}=this;const t=n.evalCode(Nr(r),Dt);if("error"in t&&t.error){const h=n.dump(t.error);t.error.dispose();return{ok:false,error:Br(this.describe(h),r)}}this.root=t.value;const s=n.resolvePromise(this.root);this.pump();const l=await Promise.race([s,this.interruption]);if(!l||this.interrupted)return{ok:false,error:Ht};if("error"in l&&l.error){const h=n.dump(l.error);l.error.dispose();return{ok:false,error:this.describe(h)}}const c=n.dump(l.value);l.value.dispose();const p=this.captureState();if(c.ok!==true)return{ok:false,error:Jt(c.error,false),state:p};return{ok:true,...typeof c.json==="string"?{valueJson:c.json}:{},state:p}}describe(r){return Jt(r,this.interrupted)}captureState(){const{context:r,encodeState:n}=this;if(!n||this.interrupted)return{error:"the program was stopped"};const t=r.callFunction(n,r.undefined);if("error"in t&&t.error){const c=r.dump(t.error);t.error.dispose();return{error:B(c??{},"message")??"state is not JSON data"}}const s=t.value;const l=r.typeof(s)==="string"?r.getString(s):void 0;s.dispose();return l===void 0?{error:"state is not JSON data"}:{json:l}}dispose(){this.ended=true;let r;try{for(const t of this.sleeps.values())if(t.alive)t.dispose();Lt(this.sleeps);for(const t of this.pending)if(t.alive)t.dispose();this.root?.dispose();this.decoder?.dispose();this.encodeState?.dispose();this.context.dispose()}catch(t){r=t}try{this.runtime.dispose()}catch(t){r??=t}if(r===void 0)return;const n=r instanceof Error?r.message:String(r);this.input.onDisposeFailed?.(n.slice(0,Lr))}};async function Bt(e){const r=await Et();const n=r.newRuntime();const t=new Ne(n,n.newContext(),e);try{t.installHost();t.setup();return await t.run(e.code)}catch(s){return{ok:false,error:t.describe(s)}}finally{t.dispose()}}if(!Vt)throw new Error("Browser program Worker requires a parent MessagePort.");var Ut=Vt;var Je=new Map;var Gt=0;var jt=false;var ae=0;function le(e){Ut.postMessage(e)}async function Gr(e){let r;const n=await Bt({code:e.code,...e.initialStateJson===void 0?{}:{initialStateJson:e.initialStateJson},maxHeapBytes:e.maxHeapBytes,deadlineAt:e.deadlineAt,onConsole:s=>le({type:"console",line:s}),onDisposeFailed:s=>{r=s},callOp:s=>new Promise(l=>{Gt+=1;const c=Gt;const p=performance.now();Je.set(c,h=>{ae+=performance.now()-p;l(h)});le({type:"op",id:c,opJson:s})})});const t=r===void 0?{}:{disposeFailure:r};le(n.ok?{type:"done",ok:true,...n.valueJson===void 0?{}:{valueJson:n.valueJson},state:n.state,opRoundTripMs:ae,...t}:{type:"done",ok:false,error:n.error,...n.state?{state:n.state}:{},opRoundTripMs:ae,...t})}async function jr(e){try{await Gr(e)}catch(r){le({type:"done",ok:false,error:{kind:"guest",name:"Error",message:r instanceof Error?r.message:String(r)},opRoundTripMs:ae})}}Ut.on("message",e=>{if(e.type==="start"){if(jt)return;jt=true;te(jr(e));return}const r=Je.get(e.id);if(!r)return;Je.delete(e.id);r(e.resultJson)});
