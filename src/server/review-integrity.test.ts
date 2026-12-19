import {it,expect} from 'vitest';
import {createStarterReelProject} from '@/core/video-dsl';
import {lectureContentHash, hasCurrentApproval, inspectLectureContent} from './lecture-preflight';

it('requires the reviewed content, independently of the review flag and project revision',()=>{
  const p=createStarterReelProject();
  p.reviewedByTeacher=true;
  p.teacherReview={contentHash:lectureContentHash(p),reviewedAt:new Date().toISOString()};
  expect(hasCurrentApproval(p)).toBe(true);
  expect(hasCurrentApproval({...p,revision:42})).toBe(true);
  expect(hasCurrentApproval({...p,title:'Thay đổi sau khi duyệt'})).toBe(false);
  p.beats[0].narration+=' Nội dung mới.';
  expect(inspectLectureContent(p).some(i=>i.code==='TEACHER_REVIEW_REQUIRED')).toBe(true);
});
