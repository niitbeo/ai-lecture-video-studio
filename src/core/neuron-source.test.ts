import {expect,it} from 'vitest';
import {neuronReference} from './neuron-source';

it('extracts one explicit neuron and leaves ambiguous exercises unresolved',()=>{
  const example='x = [2, −1], w = [0.5, 3], b = 1. ReLU';
  expect(neuronReference(example)).toEqual({x:[2,-1],w:[.5,3],bias:1,activation:'relu'});
  for(const source of [example+'; sigmoid',example+'; '+example,example.replace('0.5, 3','3'),
    example.replace('1. ReLU','1/2. ReLU'),example.replace('1. ReLU','1 + 2. ReLU')]){
    expect(neuronReference(source)).toBeUndefined();
  }
});
