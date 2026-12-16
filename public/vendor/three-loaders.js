/**
 * ThreeLoaders v1.0 — Lightweight Zero-CDN Offline 3D Model Parsers for Three.js r149
 * Supports the 3 standard architectural export formats from SketchUp, Revit, Rhino, ArchiCAD, Blender & AutoCAD 3D:
 *   - .glb (glTF 2.0 Binary — preserves node hierarchy, named layers/groups & PBR base colors)
 *   - .obj (Wavefront OBJ — preserves `o`/`g` named architectural groups for Auto Exploded View!)
 *   - .stl (Binary & ASCII STL — computes smooth/flat normals automatically)
 */
(function (global) {
  'use strict';

  function readAsciiSTL(buffer) {
    var text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    var positions = [];
    var lines = text.split(/\r\n?|\n/);
    var expected = 'solid';
    var vertices = 0;
    function numbers(tokens) {
      if (tokens.length !== 3 || tokens.some(function (t) {
        return !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(t);
      })) throw new Error('Bộ ba tọa độ STL không hợp lệ.');
      var values = tokens.map(function (t) { return Math.fround(Number(t)); });
      if (!values.every(Number.isFinite)) throw new Error('Giá trị STL vượt phạm vi hữu hạn.');
      return values;
    }
    lines.forEach(function (line, i) {
      var content = line.trim();
      if (!content) return;
      var tokens = content.split(/\s+/);
      var tag = tokens[0].toLowerCase();
      if (expected === 'solid' && tag === 'solid') {
        expected = 'facet';
      } else if (expected === 'facet' && tag === 'endsolid') {
        expected = 'solid';
      } else if (expected === 'facet' && tag === 'facet' && /^normal$/i.test(tokens[1])) {
        numbers(tokens.slice(2));
        expected = 'outer loop';
      } else if (expected === 'outer loop' && /^outer\s+loop$/i.test(content)) {
        expected = 'vertex';
        vertices = 0;
      } else if (expected === 'vertex' && tag === 'vertex') {
        var p = numbers(tokens.slice(1));
        positions.push(p[0], p[1], p[2]);
        if (++vertices === 3) expected = 'endloop';
      } else if ((expected === 'endloop' || expected === 'endfacet') && expected === content.toLowerCase()) {
        expected = expected === 'endloop' ? 'endfacet' : 'facet';
      } else {
        throw new Error('Mặt STL không hợp lệ ở dòng ' + (i + 1) + ', cần ' + expected + '.');
      }
    });
    if (expected !== 'solid') throw new Error('Tệp STL kết thúc trước khi hoàn tất khối.');
    return new Float32Array(positions);
  }

  // A closed, consistently oriented triangle mesh uses each edge twice in opposite directions.
  // Compare coordinates as rendered (float32), with no tolerance that would seal a real gap.
  function checkClosedStl(positions) {
    var vertexIds = new Map();
    var edges = new Map();
    function vertexId(i) {
      var key = positions[i] + ',' + positions[i+1] + ',' + positions[i+2];
      if (!vertexIds.has(key)) vertexIds.set(key, vertexIds.size);
      return vertexIds.get(key);
    }
    function addEdge(a, b) {
      var key = Math.min(a,b) + ':' + Math.max(a,b);
      var sign = a < b ? 1 : -1;
      if (!edges.has(key)) edges.set(key, sign);
      else if (edges.get(key) === -sign) edges.set(key, 0);
      else throw new Error('Lưới STL có cạnh nối quá hai mặt hoặc mặt ngược chiều.');
    }
    for (var i = 0; i < positions.length; i += 9) {
      var a = vertexId(i), b = vertexId(i+3), c = vertexId(i+6);
      addEdge(a,b);
      addEdge(b,c);
      addEdge(c,a);
    }
    for (var balance of edges.values()) {
      if (balance !== 0) throw new Error('Lưới STL hở ở một cạnh của khối.');
    }
  }

  function parseSTL(buffer, options) {
    var THREE = global.THREE;
    if (!THREE) throw new Error('THREE not loaded');
    var dv = new DataView(buffer);
    var count = buffer.byteLength >= 84 ? dv.getUint32(80, true) : -1;
    var positions;
    if (count >= 0 && 84 + count * 50 === buffer.byteLength) {
      positions = new Float32Array(count * 9);
      for (var i = 0; i < count; i++) {
        var start = 84 + i * 50;
        for (var k = 0; k < 12; k++) {
          var v = dv.getFloat32(start + k * 4, true);
          if (!Number.isFinite(v)) throw new Error('Mặt STL chứa giá trị không hữu hạn.');
          if (k >= 3) positions[i * 9 + k - 3] = v;
        }
      }
    } else {
      positions = readAsciiSTL(buffer);
    }
    if (!positions.length) throw new Error('Tệp STL không có mặt tam giác.');
    var a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (var j = 0; j < positions.length; j += 9) {
      a.fromArray(positions,j);
      b.fromArray(positions,j+3).sub(a);
      c.fromArray(positions,j+6).sub(a);
      if (!b.cross(c).lengthSq()) throw new Error('Mặt STL có diện tích bằng 0.');
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    function closedVolume() {
      checkClosedStl(positions);
      // A local origin reduces cancellation for CAD models drawn far from (0,0,0).
      var origin = new THREE.Vector3().fromArray(positions);
      var sum = 0;
      for (var index = 0; index < positions.length; index += 9) {
        a.fromArray(positions,index).sub(origin);
        b.fromArray(positions,index+3).sub(origin);
        c.fromArray(positions,index+6).sub(origin);
        sum += a.dot(b.cross(c));
      }
      return Math.abs(sum) / 6;
    }
    Object.defineProperty(geo, 'closedStlVolume', {get:closedVolume});
    if (options && options.requireClosed === true) closedVolume();
    geo.computeVertexNormals();
    var mat = new THREE.MeshStandardMaterial({ color: 0xf3f3f1, roughness: 0.85, metalness: 0.05 });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'STL_Model';
    var group = new THREE.Group();
    group.add(mesh);
    return group;
  }

  // Project onto the dominant plane before triangulating a concave face.
  // Keep the OBJ winding; ShapeUtils returns triangles in projected CCW order.
  function appendObjFace(THREE, face, triangles) {
    if (face.length === 3) {
      triangles.push(face[0], face[1], face[2]);
      return;
    }
    var origin = face[0];
    var relative = face.map(function (p) {
      return new THREE.Vector3(p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]);
    });
    var normal = new THREE.Vector3();
    var cross = new THREE.Vector3();
    relative.forEach(function (v, i) {
      normal.add(cross.crossVectors(v, relative[(i + 1) % relative.length]));
    });
    var dominant = Math.max(Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z));
    if (!dominant) throw new Error('Mặt OBJ suy biến hoặc có cạnh tự cắt.');
    var contour = relative.map(function (p) {
      if (Math.abs(normal.x) === dominant) return new THREE.Vector2(p.y, p.z);
      if (Math.abs(normal.y) === dominant) return new THREE.Vector2(p.z, p.x);
      return new THREE.Vector2(p.x, p.y);
    });
    var signedArea = THREE.ShapeUtils.area(contour);
    var indices = THREE.ShapeUtils.triangulateShape(contour, []);
    var covered = 0;
    indices.forEach(function (idx) {
      var a = contour[idx[0]], b = contour[idx[1]], c = contour[idx[2]];
      covered += Math.abs((b.x-a.x)*(c.y-a.y) - (b.y-a.y)*(c.x-a.x)) / 2;
      if (signedArea < 0) triangles.push(face[idx[0]], face[idx[2]], face[idx[1]]);
      else triangles.push(face[idx[0]], face[idx[1]], face[idx[2]]);
    });
    if (!indices.length || Math.abs(covered - Math.abs(signedArea)) > Math.abs(signedArea) * 1e-8) {
      throw new Error('Không thể dựng đủ diện tích mặt OBJ.');
    }
  }

  function parseOBJ(text) {
    var THREE = global.THREE;
    if (!THREE) throw new Error('THREE not loaded');
    var verts = [];
    var groups = Object.create(null);
    var curName = 'Model_01';
    groups[curName] = [];

    var lines = String(text || '').replace(/\\\r?\n/g, ' ').split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].split('#', 1)[0].trim();
      if (!ln) continue;
      var parts = ln.split(/\s+/);
      var tag = parts[0];
      if (tag === 'v') {
        var coordinates = parts.slice(1, 4).map(Number);
        if (coordinates.length !== 3 || !coordinates.every(function (n) { return Number.isFinite(Math.fround(n)); })) {
          throw new Error('Tọa độ đỉnh OBJ không hợp lệ ở dòng ' + (i + 1));
        }
        verts.push(coordinates);
      } else if ((tag === 'o' || tag === 'g') && parts.length >= 2) {
        curName = parts.slice(1).join('_');
        if (!groups[curName]) groups[curName] = [];
      } else if (tag === 'f') {
        if (parts.length < 4) throw new Error('Mặt OBJ cần ít nhất ba đỉnh ở dòng ' + (i + 1));
        var face = [];
        for (var k = 1; k < parts.length; k++) {
          var token = parts[k].split('/')[0];
          var index = Number(token);
          var vi = index < 0 ? verts.length + index : index - 1;
          if (!/^[+-]?\d+$/.test(token) || !verts[vi]) {
            throw new Error('Chỉ số đỉnh OBJ không hợp lệ ở dòng ' + (i + 1));
          }
          face.push(verts[vi]);
        }
        appendObjFace(THREE, face, groups[curName]);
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
    if (!root.children.length) throw new Error('Tệp OBJ không có mặt đa giác.');
    return root;
  }

  function parseGLB(buffer) {
    var THREE = global.THREE;
    if (!THREE) throw new Error('THREE not loaded');
    var dv = new DataView(buffer);
    function check(condition, detail) {
      if (!condition) throw new Error('GLB: ' + detail);
    }
    function nat(value) { return Number.isSafeInteger(value) && value >= 0; }
    check(buffer.byteLength >= 20 && dv.getUint32(0,true) === 0x46546c67 &&
      dv.getUint32(4,true) === 2 && dv.getUint32(8,true) === buffer.byteLength, 'sai đầu tệp hoặc độ dài GLB 2.');
    var json, binary;
    for (var pos = 12; pos < buffer.byteLength;) {
      check(pos + 8 <= buffer.byteLength, 'thiếu đầu khối.');
      var size = dv.getUint32(pos,true), tag = dv.getUint32(pos+4,true);
      check(size % 4 === 0 && pos + 8 + size <= buffer.byteLength, 'sai độ dài khối.');
      check(pos !== 12 || tag === 0x4e4f534a, 'thiếu khối JSON đầu tiên.');
      if (tag === 0x4e4f534a) {
        check(!json && pos === 12, 'vị trí khối JSON sai.');
        json = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,pos+8,size)));
      } else if (tag === 0x004e4942) {
        check(!binary, 'trùng khối BIN.');
        binary = new DataView(buffer,pos+8,size);
      }
      pos += 8 + size;
    }
    check(json && json.asset && json.asset.version === '2.0' && (!json.asset.minVersion || json.asset.minVersion === '2.0'), 'phiên bản glTF chưa hỗ trợ.');
    check((json.extensionsRequired || []).every(function (e) { return e === 'KHR_mesh_quantization'; }), 'cần phần mở rộng chưa hỗ trợ.');
    var source = json.buffers && json.buffers[0];
    check(binary && source && json.buffers.length === 1 && source.uri === undefined &&
      nat(source.byteLength) && binary.byteLength >= source.byteLength && binary.byteLength-source.byteLength <= 3,
      'cần bộ đệm hình học nhúng đầy đủ.');
    var component = {
      5120:[1,'getInt8'], 5121:[1,'getUint8'], 5122:[2,'getInt16'],
      5123:[2,'getUint16'], 5125:[4,'getUint32'], 5126:[4,'getFloat32']
    };
    function rows(viewId, byteOffset, count, components, type, read) {
      var view = json.bufferViews && json.bufferViews[viewId];
      check(view && view.buffer === 0, 'không tìm thấy vùng dữ liệu.');
      var unit = component[type][0], packed = unit * components;
      var start = view.byteOffset === undefined ? 0 : view.byteOffset;
      var offset = byteOffset === undefined ? 0 : byteOffset;
      var stride = view.byteStride === undefined ? packed : view.byteStride;
      check(nat(start) && nat(view.byteLength) && start + view.byteLength <= source.byteLength &&
        nat(offset) && (start+offset)%unit === 0 && nat(stride) && stride >= packed && stride%unit === 0 &&
        offset + (count-1)*stride + packed <= view.byteLength, 'dữ liệu đỉnh hoặc chỉ số vượt vùng bộ đệm.');
      for (var i=0;i<count;i++) {
        var address = start + offset + i*stride;
        for (var k=0;k<components;k++) {
          var value = binary[component[type][1]](address+k*unit,true);
          check(Number.isFinite(value), 'tọa độ hoặc pháp tuyến không hữu hạn.');
          read(i,k,value);
        }
      }
    }
    function accessor(id, semantic) {
      var acc = json.accessors && json.accessors[id];
      var indices = semantic === 'indices';
      var n = indices ? 1 : 3;
      check(acc && acc.type === (indices ? 'SCALAR' : 'VEC3') && nat(acc.count) && acc.count > 0,
        'sai kiểu hoặc số phần tử của ' + semantic);
      var type = acc.componentType;
      var quantized = (json.extensionsUsed || []).includes('KHR_mesh_quantization');
      var allowed = indices ? [5121,5123,5125] : quantized ? [5120,5121,5122,5123,5126] : [5126];
      check(allowed.includes(type) && !(acc.normalized && (indices || type === 5126)), 'kiểu thành phần chưa hỗ trợ cho ' + semantic);
      // Sparse accessors can have a large implicit zero-filled base.
      check(acc.count*n*4 <= 128*1024*1024, 'vùng dữ liệu sau giải mã quá lớn.');
      var out = indices ? new Uint32Array(acc.count) : new Float32Array(acc.count*n);
      var maxPositive = {5120:127,5121:255,5122:32767,5123:65535};
      function set(i,k,value) {
        out[i*n+k] = acc.normalized ? Math.max(-1,value/maxPositive[type]) : value;
      }
      if (acc.bufferView !== undefined) rows(acc.bufferView,acc.byteOffset,acc.count,n,type,set);
      else check(!acc.byteOffset, 'offset không có vùng dữ liệu.');
      if (acc.sparse) {
        var sp = acc.sparse;
        check(nat(sp.count) && sp.count > 0 && sp.count <= acc.count && sp.indices && sp.values &&
          [5121,5123,5125].includes(sp.indices.componentType), 'chỉ số sparse không hợp lệ.');
        var ids = new Uint32Array(sp.count);
        rows(sp.indices.bufferView,sp.indices.byteOffset,sp.count,1,sp.indices.componentType,function(i,k,v) {
          check(v < acc.count && (!i || v > ids[i-1]), 'chỉ số sparse ngoài phạm vi hoặc sai thứ tự.');
          ids[i]=v;
        });
        rows(sp.values.bufferView,sp.values.byteOffset,sp.count,n,type,function(i,k,v) { set(ids[i],k,v); });
      }
      return new THREE.BufferAttribute(out,n);
    }

    function buildPrimitive(prim, weights) {
      check(prim.attributes && prim.attributes.POSITION !== undefined, 'thiếu POSITION.');
      var geom = new THREE.BufferGeometry();
      var xyz = accessor(prim.attributes.POSITION,'POSITION');
      geom.setAttribute('position',xyz);
      if (prim.attributes.NORMAL !== undefined) {
        var normals = accessor(prim.attributes.NORMAL,'NORMAL');
        check(normals.count === xyz.count, 'số pháp tuyến không khớp số đỉnh.');
        geom.setAttribute('normal',normals);
      }
      if (weights.length) {
        check(prim.targets && prim.targets.length===weights.length,'số trọng số morph không khớp dữ liệu.');
        weights.forEach(function(w,i) {
          check(Number.isFinite(w),'trọng số morph không hữu hạn.');
          if (!w) return;
          var target = prim.targets[i];
          ['POSITION','NORMAL'].forEach(function(semantic) {
            if (target[semantic] === undefined) return;
            var base = geom.getAttribute(semantic==='POSITION'?'position':'normal');
            var delta = accessor(target[semantic],semantic);
            check(base && delta.count===base.count,'số đỉnh của trạng thái morph không khớp.');
            for (var k=0;k<base.array.length;k++) base.array[k] += w*delta.array[k];
          });
        });
      }
      var index = prim.indices === undefined ? undefined : accessor(prim.indices,'indices');
      if (index) {
        check(index.array.every(function(i){return i<xyz.count;}),'mặt tham chiếu đỉnh ngoài danh sách.');
        geom.setIndex(index);
      }
      var mode = prim.mode === undefined ? 4 : prim.mode;
      var count = index ? index.count : xyz.count;
      var minimum = [1,2,2,2,3,3,3];
      check(nat(mode) && mode<=6 && count>=minimum[mode] && !(mode===1 && count%2) && !(mode===4 && count%3),
        'danh sách đỉnh không khớp kiểu điểm, nét hoặc mặt.');
      if (mode === 5 || mode === 6) {
        var tris = new Uint32Array((count-2)*3);
        function at(i){return index ? index.array[i] : i;}
        for (var t=0;t<count-2;t++) {
          tris[3*t] = at(mode===6 ? 0 : t+t%2);
          tris[3*t+1] = at(mode===6 ? t+1 : t+1-t%2);
          tris[3*t+2] = at(t+2);
        }
        geom.setIndex(new THREE.BufferAttribute(tris,1));
      }
      var def = prim.material === undefined ? {} : (json.materials || [])[prim.material];
      check(def,'chỉ số vật liệu không hợp lệ.');
      var pbr = def.pbrMetallicRoughness || {}, col = new THREE.Color(0xf3f3f1);
      if (pbr.baseColorFactor) col.fromArray(pbr.baseColorFactor);
      if (index) {
        // Shared accessors can contain vertices belonging only to other primitives.
        var bounds = new THREE.Box3(), vertex = new THREE.Vector3();
        index.array.forEach(function(i){bounds.expandByPoint(vertex.fromBufferAttribute(xyz,i));});
        geom.boundingBox = bounds;
      }
      if (mode === 0) return new THREE.Points(geom,new THREE.PointsMaterial({color:col,size:5,sizeAttenuation:false}));
      if (mode < 4) {
        var lineMaterial = new THREE.LineBasicMaterial({color:col});
        if (mode===1) return new THREE.LineSegments(geom,lineMaterial);
        if (mode===2) return new THREE.LineLoop(geom,lineMaterial);
        return new THREE.Line(geom,lineMaterial);
      }
      if (!geom.attributes.normal) geom.computeVertexNormals();
      return new THREE.Mesh(geom,new THREE.MeshStandardMaterial({color:col,
        roughness:pbr.roughnessFactor === undefined ? 0.82 : pbr.roughnessFactor,
        metalness:pbr.metallicFactor === undefined ? 0.08 : pbr.metallicFactor,side:THREE.DoubleSide}));
    }
    function buildMesh(id, nodeWeights) {
      var m = json.meshes && json.meshes[id];
      check(m && m.primitives && m.primitives.length,'thiếu hình học của bộ phận.');
      var weights = nodeWeights || m.weights || [];
      var group = new THREE.Group();
      group.name = m.name || 'Mesh_'+id;
      m.primitives.forEach(function(prim){
        var item = buildPrimitive(prim,weights);
        item.name = group.name;
        group.add(item);
      });
      return group;
    }
    function vector(value,length) {
      check(Array.isArray(value) && value.length===length && value.every(Number.isFinite),'biến đổi nút không hợp lệ.');
      return value;
    }
    var seen = new Set();
    function buildNode(id) {
      var node = json.nodes && json.nodes[id];
      check(node && !seen.has(id), 'cây nút không hợp lệ.');
      seen.add(id);
      check(node.skin === undefined, 'chưa hỗ trợ khung xương trong mô hình CAD tĩnh.');
      var obj = new THREE.Group();
      obj.name = node.name || 'Node_'+id;
      if (node.matrix !== undefined) {
        obj.matrix.fromArray(vector(node.matrix,16));
        obj.matrixAutoUpdate = false;
      } else {
        if (node.translation) obj.position.fromArray(vector(node.translation,3));
        if (node.rotation) obj.quaternion.fromArray(vector(node.rotation,4));
        if (node.scale) obj.scale.fromArray(vector(node.scale,3));
      }
      if (node.mesh !== undefined) obj.add(buildMesh(node.mesh,node.weights));
      (node.children || []).forEach(function(idx){obj.add(buildNode(idx));});
      return obj;
    }
    var root = new THREE.Group();
    if (json.scenes || json.scene !== undefined) {
      var scene = (json.scenes || [])[json.scene === undefined ? 0 : json.scene];
      check(scene,'không tìm thấy cảnh đã chọn.');
      (scene.nodes || []).forEach(function(id){root.add(buildNode(id));});
    } else if (json.nodes && json.nodes.length) {
      var children = new Set();
      json.nodes.forEach(function(n){(n.children || []).forEach(function(i){children.add(i);});});
      json.nodes.forEach(function(n,i){if(!children.has(i))root.add(buildNode(i));});
      check(seen.size===json.nodes.length,'cây nút không hợp lệ.');
    } else {
      (json.meshes || []).forEach(function(m,i){root.add(buildMesh(i));});
    }
    root.userData.glbSource = true;
    root.userData.glbHasAnimations = !!(json.animations && json.animations.length);
    return root;
  }

  function normalizeToPlinth(group, targetSize) {
    var THREE = global.THREE;
    var size = targetSize === undefined ? 3.2 : Number(targetSize);
    if (!Number.isFinite(size) || size <= 0) throw new Error('Kích thước hiển thị 3D phải dương.');
    group.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(group);
    var sz = new THREE.Vector3();
    box.getSize(sz);
    var maxDim = Math.max(sz.x, sz.y, sz.z);
    if (box.isEmpty() || !Number.isFinite(maxDim)) throw new Error('Mô hình 3D thiếu kích thước hữu hạn.');
    var pointOnly = true;
    if (!maxDim) {
      group.traverse(function(ch){if (ch.geometry && !ch.isPoints) pointOnly=false;});
      if (!pointOnly) throw new Error('Mô hình 3D thiếu kích thước hữu hạn.');
    }
    var sc = maxDim ? size / maxDim : 1;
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

  function loadUrl(url, extHint, options) {
    var cleanUrl = String(url || '');
    var dataIdx = cleanUrl.indexOf('data:');
    if (dataIdx > 0) cleanUrl = cleanUrl.slice(dataIdx);
    var ext = String(extHint || '').trim().toLowerCase().replace(/^\./, '');
    if (!ext) {
      var fileExt = cleanUrl.match(/\.(obj|stl|glb)(?=$|[?#&])/i);
      var modelType = cleanUrl.match(/^data:model\/(obj|stl|gltf-binary)[;,]/i);
      ext = fileExt ? fileExt[1].toLowerCase() : modelType ? modelType[1].toLowerCase() : '';
      if (!ext && /^data:text\/plain[;,]/i.test(cleanUrl)) ext = 'obj';
    }
    return fetch(cleanUrl).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status + ' khi tải mô hình 3D');
      if (ext === 'obj') {
        return res.text().then(function (t) { return normalizeToPlinth(parseOBJ(t)); });
      }
      return res.arrayBuffer().then(function (buf) {
        if (ext === 'stl') return normalizeToPlinth(parseSTL(buf, options));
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
