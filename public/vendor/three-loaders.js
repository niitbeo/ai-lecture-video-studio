/**
 * ThreeLoaders v1.0 — Lightweight Zero-CDN Offline 3D Model Parsers for Three.js r149
 * Supports the 3 standard architectural export formats from SketchUp, Revit, Rhino, ArchiCAD, Blender & AutoCAD 3D:
 *   - .glb (glTF 2.0 Binary — preserves node hierarchy, named layers/groups & PBR base colors)
 *   - .obj (Wavefront OBJ — preserves `o`/`g` named architectural groups for Auto Exploded View!)
 *   - .stl (Binary & ASCII STL — computes smooth/flat normals automatically)
 */
(function (global) {
  'use strict';

  function parseSTL(buffer) {
    var THREE = global.THREE;
    if (!THREE) throw new Error('THREE not loaded');
    var dv = new DataView(buffer);
    var isBinary = false;
    if (buffer.byteLength >= 84) {
      var faceCount = dv.getUint32(80, true);
      if (84 + faceCount * 50 === buffer.byteLength) isBinary = true;
    }

    var positions = [];
    var normals = [];

    if (isBinary) {
      var faces = dv.getUint32(80, true);
      var off = 84;
      for (var i = 0; i < faces; i++) {
        var nx = dv.getFloat32(off, true), ny = dv.getFloat32(off + 4, true), nz = dv.getFloat32(off + 8, true);
        off += 12;
        for (var v = 0; v < 3; v++) {
          positions.push(dv.getFloat32(off, true), dv.getFloat32(off + 4, true), dv.getFloat32(off + 8, true));
          normals.push(nx, ny, nz);
          off += 12;
        }
        off += 2;
      }
    } else {
      var text = new TextDecoder('utf-8').decode(new Uint8Array(buffer));
      var lines = text.split(/\r?\n/);
      var curN = [0, 1, 0];
      for (var li = 0; li < lines.length; li++) {
        var ln = lines[li].trim();
        if (ln.indexOf('facet normal') === 0) {
          var np = ln.split(/\s+/);
          curN = [parseFloat(np[2]) || 0, parseFloat(np[3]) || 1, parseFloat(np[4]) || 0];
        } else if (ln.indexOf('vertex') === 0) {
          var vp = ln.split(/\s+/);
          positions.push(parseFloat(vp[1]) || 0, parseFloat(vp[2]) || 0, parseFloat(vp[3]) || 0);
          normals.push(curN[0], curN[1], curN[2]);
        }
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (normals.length === positions.length) {
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    }
    geo.computeVertexNormals();
    var mat = new THREE.MeshStandardMaterial({ color: 0xf3f3f1, roughness: 0.85, metalness: 0.05 });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'STL_Model';
    var group = new THREE.Group();
    group.add(mesh);
    return group;
  }

  function parseOBJ(text) {
    var THREE = global.THREE;
    if (!THREE) throw new Error('THREE not loaded');
    var verts = [];
    var groups = {};
    var curName = 'Model_01';
    groups[curName] = [];

    var lines = String(text || '').split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (!ln || ln[0] === '#') continue;
      var parts = ln.split(/\s+/);
      var tag = parts[0];
      if (tag === 'v' && parts.length >= 4) {
        verts.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0]);
      } else if ((tag === 'o' || tag === 'g') && parts.length >= 2) {
        curName = parts.slice(1).join('_').slice(0, 48) || curName;
        if (!groups[curName]) groups[curName] = [];
      } else if (tag === 'f' && parts.length >= 4) {
        var idxList = [];
        for (var k = 1; k < parts.length; k++) {
          var rawIdx = parseInt(parts[k].split('/')[0], 10);
          if (!Number.isFinite(rawIdx)) continue;
          var vi = rawIdx < 0 ? verts.length + rawIdx : rawIdx - 1;
          if (vi >= 0 && vi < verts.length) idxList.push(vi);
        }
        // Fan triangulate n-gon faces cleanly
        for (var t = 1; t < idxList.length - 1; t++) {
          groups[curName].push(verts[idxList[0]], verts[idxList[t]], verts[idxList[t + 1]]);
        }
      }
    }

    var root = new THREE.Group();
    Object.keys(groups).forEach(function (name) {
      var tris = groups[name];
      if (!tris.length) return;
      var pos = new Float32Array(tris.length * 3);
      for (var p = 0; p < tris.length; p++) {
        pos[p * 3] = tris[p][0];
        pos[p * 3 + 1] = tris[p][1];
        pos[p * 3 + 2] = tris[p][2];
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      var mat = new THREE.MeshStandardMaterial({ color: 0xf3f3f1, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      root.add(mesh);
    });
    return root;
  }

  function parseGLB(buffer) {
    var THREE = global.THREE;
    if (!THREE) throw new Error('THREE not loaded');
    var dv = new DataView(buffer);
    if (buffer.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) {
      throw new Error('Không phải file GLB (glTF 2.0 binary) hợp lệ.');
    }
    var offset = 12;
    var json = null;
    var binBytes = null;
    while (offset + 8 <= buffer.byteLength) {
      var chunkLen = dv.getUint32(offset, true);
      var chunkType = dv.getUint32(offset + 4, true);
      offset += 8;
      if (chunkType === 0x4e4f534a) {
        json = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buffer, offset, chunkLen)));
      } else if (chunkType === 0x004e4942) {
        binBytes = new Uint8Array(buffer, offset, chunkLen);
      }
      offset += chunkLen;
    }
    if (!json || !binBytes) throw new Error('File GLB thiếu dữ liệu JSON hoặc BIN.');

    var COMP_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
    var TYPE_COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

    function readAccessor(accIdx) {
      var acc = json.accessors[accIdx];
      var bv = json.bufferViews[acc.bufferView];
      var numComp = TYPE_COUNT[acc.type] || 1;
      var cSize = COMP_SIZE[acc.componentType] || 4;
      var stride = bv.byteStride || (numComp * cSize);
      var baseOff = (bv.byteOffset || 0) + (acc.byteOffset || 0);
      var count = acc.count;
      var out = acc.componentType === 5126 ? new Float32Array(count * numComp) : new Uint32Array(count * numComp);
      var view = new DataView(binBytes.buffer, binBytes.byteOffset, binBytes.byteLength);
      for (var i = 0; i < count; i++) {
        var row = baseOff + i * stride;
        for (var c = 0; c < numComp; c++) {
          var p = row + c * cSize;
          var val = 0;
          if (acc.componentType === 5126) val = view.getFloat32(p, true);
          else if (acc.componentType === 5125) val = view.getUint32(p, true);
          else if (acc.componentType === 5123) val = view.getUint16(p, true);
          else if (acc.componentType === 5121) val = view.getUint8(p);
          else if (acc.componentType === 5122) val = view.getInt16(p, true);
          out[i * numComp + c] = val;
        }
      }
      return { array: out, itemSize: numComp };
    }

    function buildMesh(meshIdx) {
      var mDef = json.meshes[meshIdx];
      var g = new THREE.Group();
      g.name = mDef.name || ('Mesh_' + meshIdx);
      (mDef.primitives || []).forEach(function (prim) {
        if (!prim.attributes || prim.attributes.POSITION === undefined) return;
        var geo = new THREE.BufferGeometry();
        var pos = readAccessor(prim.attributes.POSITION);
        geo.setAttribute('position', new THREE.BufferAttribute(pos.array, 3));
        if (prim.attributes.NORMAL !== undefined) {
          var norm = readAccessor(prim.attributes.NORMAL);
          geo.setAttribute('normal', new THREE.BufferAttribute(norm.array, 3));
        }
        if (prim.indices !== undefined) {
          var ind = readAccessor(prim.indices);
          geo.setIndex(new THREE.BufferAttribute(ind.array, 1));
        }
        if (!geo.attributes.normal) geo.computeVertexNormals();
        var col = new THREE.Color(0xf3f3f1);
        var rough = 0.82, metal = 0.08;
        if (prim.material !== undefined && json.materials && json.materials[prim.material]) {
          var pbr = json.materials[prim.material].pbrMetallicRoughness || {};
          if (Array.isArray(pbr.baseColorFactor)) {
            col.setRGB(pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2]);
          }
          if (typeof pbr.roughnessFactor === 'number') rough = pbr.roughnessFactor;
          if (typeof pbr.metallicFactor === 'number') metal = pbr.metallicFactor;
        }
        var mat = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, side: THREE.DoubleSide });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.name = g.name;
        g.add(mesh);
      });
      return g;
    }

    function buildNode(nodeIdx) {
      var nDef = json.nodes[nodeIdx];
      var obj = new THREE.Group();
      obj.name = nDef.name || ('Node_' + nodeIdx);
      if (Array.isArray(nDef.matrix) && nDef.matrix.length === 16) {
        var m4 = new THREE.Matrix4();
        m4.fromArray(nDef.matrix);
        m4.decompose(obj.position, obj.quaternion, obj.scale);
      } else {
        if (Array.isArray(nDef.translation)) obj.position.set(nDef.translation[0], nDef.translation[1], nDef.translation[2]);
        if (Array.isArray(nDef.rotation)) obj.quaternion.set(nDef.rotation[0], nDef.rotation[1], nDef.rotation[2], nDef.rotation[3]);
        if (Array.isArray(nDef.scale)) obj.scale.set(nDef.scale[0], nDef.scale[1], nDef.scale[2]);
      }
      if (nDef.mesh !== undefined) obj.add(buildMesh(nDef.mesh));
      if (Array.isArray(nDef.children)) {
        nDef.children.forEach(function (ci) { obj.add(buildNode(ci)); });
      }
      return obj;
    }

    var root = new THREE.Group();
    var sceneDef = (json.scenes && json.scenes[json.scene || 0]) || null;
    var rootNodes = sceneDef && Array.isArray(sceneDef.nodes) ? sceneDef.nodes : [];
    if (rootNodes.length) {
      rootNodes.forEach(function (ni) { root.add(buildNode(ni)); });
    } else if (Array.isArray(json.meshes)) {
      json.meshes.forEach(function (_, mi) { root.add(buildMesh(mi)); });
    }
    return root;
  }

  function normalizeToPlinth(group, targetSize) {
    var THREE = global.THREE;
    var size = targetSize || 3.2;
    group.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(group);
    var sz = new THREE.Vector3();
    var ctr = new THREE.Vector3();
    box.getSize(sz);
    box.getCenter(ctr);
    var maxDim = Math.max(sz.x, sz.y, sz.z) || 1;
    var sc = size / maxDim;
    group.scale.multiplyScalar(sc);
    group.updateMatrixWorld(true);
    var box2 = new THREE.Box3().setFromObject(group);
    var ctr2 = new THREE.Vector3();
    box2.getCenter(ctr2);
    group.position.x -= ctr2.x;
    group.position.z -= ctr2.z;
    group.position.y -= box2.min.y;
    group.traverse(function (ch) {
      if (ch.isMesh) {
        ch.castShadow = true;
        ch.receiveShadow = true;
      }
    });
    return group;
  }

  function loadUrl(url, extHint) {
    var cleanUrl = String(url || '');
    var dataIdx = cleanUrl.indexOf('data:');
    if (dataIdx > 0) cleanUrl = cleanUrl.slice(dataIdx);
    var ext = String(extHint || cleanUrl || '').toLowerCase();
    return fetch(cleanUrl).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status + ' khi tải mô hình 3D');
      if (ext.indexOf('.obj') >= 0) {
        return res.text().then(function (t) { return normalizeToPlinth(parseOBJ(t)); });
      }
      return res.arrayBuffer().then(function (buf) {
        if (ext.indexOf('.stl') >= 0) return normalizeToPlinth(parseSTL(buf));
        return normalizeToPlinth(parseGLB(buf));
      });
    });
  }

  global.ThreeLoaders = {
    parseSTL: parseSTL,
    parseOBJ: parseOBJ,
    parseGLB: parseGLB,
    normalizeToPlinth: normalizeToPlinth,
    loadUrl: loadUrl,
  };
})(typeof window !== 'undefined' ? window : globalThis);
