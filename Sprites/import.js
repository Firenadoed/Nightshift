(function(){
  var source="E:/Nightshift/Sprites/Recess.aseprite";
  app.open(source);
  var s=app.activeSprite;
  if(!s||s.filename.replace(/\\/g,'/')!==source||s.layerCount!==6||s.width!==336||s.height!==72)throw Error('Wrong source');
  for(var i=0;i<6;i++){
    for(var j=0;j<8;j++)if(!s.layer(i).cel(j))throw Error('Missing cel');
    if(s.layer(i).cel(8))throw Error('Extra frame');
  }
  s.saveAs("E:/Nightshift/Sprites/Recess-MCP.aseprite",true);
  console.log('Nightshift: 6 layers, eight frames saved');
})();
